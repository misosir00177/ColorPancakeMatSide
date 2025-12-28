// Initialize Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const db = firebase.database();

// Color definitions mapping to CSS classes
const COLOR_POOL = [
    { name: "Red", hex: "#FF0000", className: "border-Red" },
    { name: "Yellow", hex: "#FFD700", className: "border-Yellow" },
    { name: "Blue", hex: "#0044FF", className: "border-Blue" },
    { name: "Green", hex: "#00CC00", className: "border-Green" },
    { name: "Purple", hex: "#800080", className: "border-Purple" },
    { name: "Orange", hex: "#FF6600", className: "border-Orange" },
    { name: "Pink", hex: "#FF69B4", className: "border-Pink" },
    { name: "Brown", hex: "#8B4513", className: "border-Brown" },
    { name: "Gray", hex: "#808080", className: "border-Gray" },
    { name: "Black", hex: "#000000", className: "border-Black" },
    { name: "White", hex: "#FFFFFF", className: "border-White" },
    { name: "Cyan", hex: "#00FFFF", className: "border-Cyan" },
];

class MatSimulation {
    constructor() {
        // Cache DOM elements
        this.cells = Array.from(document.querySelectorAll('.grid-cell'));
        this.statusElement = document.getElementById('status');
        this.debugElement = document.getElementById('debug-info');
        this.questionCountElement = document.getElementById('question-count');
        this.gridContainer = document.getElementById('gridContainer');

        // State Management
        this.state = {
            isGameStarted: false,
            currentQuestion: null,
            questionCount: 0,
            lastProcessedQuestionTime: 0,
            isLocked: false, // Input lock (prevents double submission)
            resetTimeoutId: null,
            correctCellIndex: -1
        };

        this.init();
    }

    init() {
        this.statusElement.textContent = 'Connecting...';
        
        // 1. Connection Status
        db.ref('.info/connected').on('value', (snap) => {
            const connected = snap.val() === true;
            this.statusElement.textContent = connected ? 'Connected' : 'Disconnected';
            this.statusElement.className = `status ${connected ? 'connected' : 'disconnected'}`;
        });

        // 2. Game Start/End Listener
        db.ref('game_session/isGameStarted').on('value', (snapshot) => {
            const isStarted = snapshot.val() === true;
            
            if (isStarted && !this.state.isGameStarted) {
                // Game Start
                this.state.isGameStarted = true;
                this.state.questionCount = 0;
                this.updateQuestionCount();
                this.debugElement.textContent = 'Game Started!';
            } else if (!isStarted && this.state.isGameStarted) {
                // Game End
                this.state.isGameStarted = false;
                this.debugElement.textContent = 'Game Ended';
                this.statusElement.textContent = 'Game Over';
                this.resetGrid();
            }
        });

        // 3. Question Listener
        db.ref('game_session/current_question').on('value', (snapshot) => {
            const data = snapshot.val();
            if (data && this.state.isGameStarted) {
                // Check if it's a new question we haven't processed
                if (data.timestamp !== this.state.lastProcessedQuestionTime) {
                    // Only process if score is 0 (new question)
                    if (data.gettedScore === 0) {
                        this.handleNewQuestion(data);
                    }
                }
            }
        });

        // 4. Hardware Input Listener (Optimized)
        // We use limitToLast(1) but filter strictly by timestamp
        db.ref('mat_presses').limitToLast(1).on('child_added', (snapshot) => {
            if (!this.state.isGameStarted || !this.state.currentQuestion || this.state.isLocked) return;

            const pressData = snapshot.val();
            const pressTime = this.parseTimestamp(pressData);

            // Strict timing check: Press must be AFTER the question appeared
            // Added 50ms buffer to be safe against clock skew
            if (pressTime > (this.state.currentQuestion.timestamp + 50)) {
                this.processInput(pressData.matNumber, 'hardware');
            }
        });

        // 5. UI Click Listener (Event Delegation)
        this.gridContainer.addEventListener('click', (e) => {
            const cell = e.target.closest('.grid-cell');
            if (cell) {
                const index = parseInt(cell.dataset.index);
                // Pass matNumber (1-9)
                this.handleLocalClick(index + 1);
            }
        });
    }

    parseTimestamp(data) {
        if (typeof data.date === 'string') return new Date(data.date).getTime();
        if (typeof data.timestamp === 'number') return data.timestamp;
        return Date.now();
    }

    handleNewQuestion(data) {
        // Cancel any pending reset to prevent "flicker" or race conditions
        if (this.state.resetTimeoutId) {
            clearTimeout(this.state.resetTimeoutId);
            this.state.resetTimeoutId = null;
        }

        this.state.currentQuestion = data;
        this.state.lastProcessedQuestionTime = data.timestamp;
        this.state.questionCount++;
        this.state.isLocked = false; // Unlock input
        this.updateQuestionCount();
        
        this.debugElement.textContent = `Target: ${data.word}`;

        // Logic: Determine correct cell and colors
        this.state.correctCellIndex = Math.floor(Math.random() * 9);
        
        // Prepare colors
        let availableColors = COLOR_POOL.filter(c => c.hex !== data.correctColor);
        availableColors = this.shuffle(availableColors);

        // Batch DOM updates using requestAnimationFrame for smoothness
        requestAnimationFrame(() => {
            this.cells.forEach((cell, index) => {
                // Reset classes
                cell.className = 'grid-cell';
                cell.style.backgroundColor = ''; // Clear inline styles if any
                cell.style.borderColor = '';

                if (index === this.state.correctCellIndex) {
                    // Find the class for the correct color
                    const correctColorObj = COLOR_POOL.find(c => c.hex === data.correctColor);
                    if (correctColorObj) {
                        cell.classList.add(correctColorObj.className);
                    } else {
                        // Fallback if exact hex match fails (shouldn't happen if data is consistent)
                        cell.style.borderColor = data.correctColor;
                    }
                    cell.classList.add('highlight-correct');
                } else {
                    if (availableColors.length > 0) {
                        const colorObj = availableColors.pop();
                        cell.classList.add(colorObj.className);
                    }
                }
            });
        });
    }

    handleLocalClick(matNumber) {
        if (!this.state.isGameStarted || !this.state.currentQuestion || this.state.isLocked) return;
        
        // Visual feedback immediately
        const index = matNumber - 1;
        if (this.cells[index]) {
            this.cells[index].classList.add('processing');
        }

        this.processInput(matNumber, 'local');
    }

    processInput(matNumber, source) {
        if (this.state.isLocked) return;
        this.state.isLocked = true; // Lock immediately

        const pressedIndex = (matNumber || 0) - 1;
        if (pressedIndex < 0 || pressedIndex > 8) return;

        const isCorrect = pressedIndex === this.state.correctCellIndex;
        const scoreChange = isCorrect ? 2 : -1;

        // Update Firebase
        // Note: For local clicks, we ONLY update score, we do NOT write to mat_presses
        this.sendScoreUpdate(scoreChange);

        // Visual Feedback
        requestAnimationFrame(() => {
            // Ensure the pressed cell looks processed
            if (this.cells[pressedIndex]) {
                this.cells[pressedIndex].classList.add('processing');
            }

            // Schedule cleanup
            // We wait briefly to show the user their selection was registered
            this.state.resetTimeoutId = setTimeout(() => {
                this.clearBoardExcept(pressedIndex);
                this.state.resetTimeoutId = null;
            }, 200); // Reduced from 300ms for snappier feel
        });
    }

    clearBoardExcept(keepIndex) {
        this.cells.forEach((cell, index) => {
            if (index !== keepIndex) {
                // Remove color classes to turn them gray/default
                cell.className = 'grid-cell'; 
            }
        });
    }

    resetGrid() {
        if (this.state.resetTimeoutId) {
            clearTimeout(this.state.resetTimeoutId);
            this.state.resetTimeoutId = null;
        }
        this.cells.forEach(cell => {
            cell.className = 'grid-cell';
            cell.style = '';
        });
    }

    sendScoreUpdate(scoreChange) {
        if (this.state.currentQuestion) {
            this.state.currentQuestion.gettedScore = scoreChange;
        }
        db.ref('game_session/current_question').update({
            gettedScore: scoreChange
        }).catch(console.error);
    }

    updateQuestionCount() {
        if (this.questionCountElement) {
            this.questionCountElement.textContent = this.state.questionCount;
        }
    }

    shuffle(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new MatSimulation();
});
