// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// 從開始畫面進入：先輸入名字，再倒數 3,2,1，才真的開始
function startGame() {
    const startScreen = document.getElementById('startScreen');
    if (startScreen) startScreen.style.display = 'none';

    openNameScreen(); // ✅ 改成先開名字頁
}

function openNameScreen() {
    const ns = document.getElementById('nameScreen');
    if (!ns) return;

    ns.style.display = 'flex';

    const input = document.getElementById('nameInput');
    if (input) {
        input.value = '';
        input.focus();
        input.onkeydown = (e) => {
            if (e.key === 'Enter') confirmName();
        };
    }
}

function confirmName() {
    const input = document.getElementById('nameInput');
    const name = (input?.value || '').trim() || 'Ben';

    document.getElementById('playerName').textContent = name;

    const ns = document.getElementById('nameScreen');
    if (ns) ns.style.display = 'none';

    runStartCountdown(); // ✅ 進入 3,2,1
}

function runStartCountdown() {
    const overlay = document.getElementById('countdownOverlay');
    const num = document.getElementById('countdownNumber');
    if (!overlay || !num) {
        startRealGame();
        return;
    }

    overlay.style.display = 'flex';

    const replay = (cls) => {
        num.classList.remove('pop', 'go'); // 先清乾淨
        void num.offsetWidth;             // 強制 reflow 讓動畫可重播
        num.classList.add(cls);           // 加回要播的動畫 class
    };

    //  3 → 2 → 1
    let step = 3;
    num.textContent = String(step);
    replay('pop');

    clearInterval(countdownInterval);
    countdownInterval = setInterval(() => {
        step--;

        if (step >= 1) {
            num.textContent = String(step);
            replay('pop');
            return;
        }

        // 顯示 GO!（只縮放，不閃）
        clearInterval(countdownInterval);

        num.classList.remove('pop', 'go'); // 先清掉
        num.textContent = 'GO!';

        void num.offsetWidth;             // 🔥 一定要有，強制重播動畫
        num.classList.add('pop');          // ✅ GO! 也用 pop

        setTimeout(() => {
            overlay.style.display = 'none';
            startRealGame();
        }, 500);
    }, 1000);
}



function startRealGame() {
    // 防呆：避免重複開始
    if (gameStarted) return;
    gameStarted = true;

    resetQuestions();

    // 每次正式開始都重置狀態
    currentQuestion = 0;
    score = 0;
    timeLeft = 60;
    isPaused = false;

    document.getElementById('score').textContent = '00';
    document.getElementById('timer').textContent = '01:00';

    // 清掉舊 timer，避免多條 setInterval 疊加
    clearInterval(timerInterval);

    // ✅ 真正開始：載入題目＋啟動計時
    initGame();
}


// ===== 題庫：隨機出題，整場 word 不重複 =====
const COLOR_POOL = [
    { name: "Red", hex: "#FF0000" },
    { name: "Yellow", hex: "#FFD700" },
    { name: "Blue", hex: "#0066FF" },
    { name: "Green", hex: "#00B050" },
    { name: "Purple", hex: "#7F3FBF" },
    { name: "Orange", hex: "#FF8C00" },
    { name: "Pink", hex: "#FF4FA3" },
    { name: "Brown", hex: "#8B5A2B" },
    { name: "Gray", hex: "#808080" },
    { name: "Black", hex: "#111111" },
    { name: "White", hex: "#FFFFFF" },
    { name: "Cyan", hex: "#00D5FF" },
];

function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

function generateQuestions(n) {
    const maxN = Math.min(n, COLOR_POOL.length);
    const words = shuffle(COLOR_POOL);
    const qs = [];

    for (let i = 0; i < maxN; i++) {
        const wordObj = words[i];

        const candidates = COLOR_POOL.filter(c => c.name !== wordObj.name);
        const pick = shuffle(candidates);

        const textObj = pick[0];
        const circleObj = pick.find(c => c.name !== textObj.name);

        qs.push({
            word: wordObj.name,          // 玩家要選的意思
            textColor: textObj.hex,      // 字的顏色（干擾）
            circleColor: circleObj.hex   // 圓的顏色（干擾）
        });
    }
    return qs;
}

// ✅ 本場題數（可改 10、12）
const QUESTION_COUNT = 10;
let questions = generateQuestions(QUESTION_COUNT);

function resetQuestions() {
    questions = generateQuestions(QUESTION_COUNT);
    currentQuestion = 0;
}



let currentQuestion = 0;
let score = 0;
let timeLeft = 60;
let timerInterval;
let isPaused = false;
let gameStarted = false; // 避免重複啟動
let countdownInterval = null;
let playerActionListener = null;


// 初始化遊戲
function initGame() {
    loadQuestion();
    startTimer();

    // Listen for updates on current_question (specifically gettedScore)
    const questionRef = db.ref('game_session/current_question');
    // Remove any existing listener to be safe
    questionRef.off();
    
    playerActionListener = questionRef.on('value', (snapshot) => {
        const data = snapshot.val();
        // Check if data exists and gettedScore is non-zero
        if (data && data.gettedScore !== undefined && data.gettedScore !== 0) {
            const receivedScore = data.gettedScore;
            
            // Update score based on received value
            score += receivedScore;
            if (score < 0) score = 0; 
            document.getElementById('score').textContent = String(score).padStart(2, '0');

            // Visual feedback
            const q = questions[currentQuestion];
            const buttons = document.querySelectorAll('.answer-btn');
            buttons.forEach(btn => btn.disabled = true);
            
            // Highlight the correct answer
            buttons.forEach(btn => {
                if (btn.textContent === q.word) btn.classList.add('correct');
            });

            // Move to next question
            setTimeout(() => {
                currentQuestion++;
                loadQuestion();
            }, 700);
        }
    });
}


// 載入題目
function loadQuestion() {
    if (currentQuestion >= questions.length) {
        currentQuestion = 0; // ✅ 循環
    }

    //if (currentQuestion >= questions.length) {
    //    endGame();
    //   return;
    //}

    const q = questions[currentQuestion];

    // Find the hex code for the correct answer (q.word)
    const correctColorObj = COLOR_POOL.find(c => c.name === q.word);
    const correctHex = correctColorObj ? correctColorObj.hex : "#000000";

    // Update Firebase
    db.ref('game_session/current_question').set({
        word: q.word,
        correctColor: correctHex, // The color the mat needs to be
        displayColor: q.textColor, // The color of the text (interference)
        timestamp: Date.now(),
        gettedScore: 0 // Initialize as 0, waiting for Part 2 to update
    });

    // 中央文字：顯示 word，但顏色用 textColor
    const charDisplay = document.getElementById('character');
    charDisplay.textContent = q.word.toUpperCase();
    charDisplay.style.color = q.textColor;

    // 後面圓形：用 circleColor（你的圓是 .magnifier）
    const magnifier = document.querySelector('.magnifier');
    if (magnifier) magnifier.style.background = q.circleColor;

    // 生成 3 個選項：1 正確 + 2 錯誤（不重複）
    const buttonsContainer = document.getElementById('answerButtons');
    if (buttonsContainer) buttonsContainer.innerHTML = '';

    //buttonsContainer.innerHTML = '';

    const allNames = COLOR_POOL.map(c => c.name);
    const wrongs = shuffle(allNames.filter(n => n !== q.word)).slice(0, 2);
    const options = shuffle([q.word, ...wrongs]);

    options.forEach(label => {
        const btn = document.createElement('button');
        btn.className = 'answer-btn';
        btn.textContent = label;
        btn.onclick = () => checkAnswer(label);
        buttonsContainer.appendChild(btn);
    });
}


// 檢查答案
function checkAnswer(selectedLabel) {
    const q = questions[currentQuestion];
    const buttons = document.querySelectorAll('.answer-btn');
    buttons.forEach(btn => btn.disabled = true);

    const isCorrect = selectedLabel === q.word;

    // 標示正確/錯誤
    buttons.forEach(btn => {
        if (btn.textContent === q.word) btn.classList.add('correct');
        if (!isCorrect && btn.textContent === selectedLabel) btn.classList.add('wrong');
    });

    if (isCorrect) {
        score++;
        document.getElementById('score').textContent = String(score).padStart(2, '0');
    }

    setTimeout(() => {
        currentQuestion++;
        loadQuestion();
    }, 700);
}


// 計時器
function startTimer() {
    timerInterval = setInterval(() => {
        if (!isPaused) {
            timeLeft--;
            const minutes = Math.floor(timeLeft / 60);
            const seconds = timeLeft % 60;
            document.getElementById('timer').textContent =
                `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

            if (timeLeft <= 0) {
                endGame();
            }
        }
    }, 1000);
}

// 🔥 結束遊戲
function endGame() {
    clearInterval(timerInterval);
    gameStarted = false;

    // Detach Firebase listener
    if (playerActionListener) {
        db.ref('game_session/current_question').off('value', playerActionListener);
        playerActionListener = null;
    }

    // 顯示最後得分頁
    document.getElementById('resultPlayer').textContent =
        document.getElementById('playerName').textContent;

    document.getElementById('resultScore').textContent =
        String(score).padStart(2, '0');

    document.getElementById('resultScreen').style.display = 'flex';
}


function resetGame() {
    // 停止計時
    clearInterval(timerInterval);
    clearInterval(countdownInterval);

    // Detach Firebase listener
    if (playerActionListener) {
        db.ref('game_session/current_question').off('value', playerActionListener);
        playerActionListener = null;
    }

    // 重置狀態
    currentQuestion = 0;
    score = 0;
    timeLeft = 60;
    isPaused = false;
    gameStarted = false;

    document.getElementById('score').textContent = '00';
    document.getElementById('timer').textContent = '01:00';

    // 清空答案按鈕（可選）
    const buttonsContainer = document.getElementById('answerButtons');
    if (buttonsContainer) buttonsContainer.innerHTML = '';

    // 關閉 end screen
    const endScreen = document.getElementById('endScreen');
    if (endScreen) endScreen.classList.remove('active');

    // 回到開始畫面
    const startScreen = document.getElementById('startScreen');
    if (startScreen) startScreen.style.display = 'flex';

    // ⭐ 只有當選單本來是開的時候才關掉
    const menuPanel = document.getElementById('menuPanel');
    if (menuPanel && menuPanel.classList.contains('active')) {
        toggleMenu();
    }
    const resultScreen = document.getElementById('resultScreen');
    if (resultScreen) resultScreen.style.display = 'none';
}





// 選單功能
function toggleMenu() {
    document.getElementById('menuPanel').classList.toggle('active');
}

function pauseGame() {
    isPaused = !isPaused;
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems[1].textContent = isPaused ? 'Play' : 'Pause';
    toggleMenu();
}

function changePlayer() {
    const newName = prompt('請輸入玩家名字：', document.getElementById('playerName').textContent);
    if (newName && newName.trim() !== '') {
        document.getElementById('playerName').textContent = newName.trim();
    }
    toggleMenu();
}

// 啟動遊戲
window.onload = function () {

};


function handleRestartFromResult() {
    document.getElementById('resultScreen').style.display = 'none';
    resetGame(); // 你原本的 resetGame（回到 start）
}



// 下面只是寫來測試換題目跟得分而已

function nextQuestionLoop() {
    currentQuestion = (currentQuestion + 1) % questions.length;
    loadQuestion();
}

function bindTestButtonsOnce() {
    const btnCorrect = document.getElementById('btnCorrect');
    const btnWrong = document.getElementById('btnWrong');
    if (!btnCorrect || !btnWrong) return;

    if (btnCorrect.dataset.bound === "1") return; // 防重複綁定
    btnCorrect.dataset.bound = "1";
    btnWrong.dataset.bound = "1";

    btnCorrect.addEventListener('click', () => {
        if (!gameStarted) return;
        score += 2;
        document.getElementById('score').textContent = String(score).padStart(2, '0');
        nextQuestionLoop();
    });

    btnWrong.addEventListener('click', () => {
        if (!gameStarted) return;
        score -= 1;
        if (score < 0) score = 0; // 不想低於0可保留；想允許負分就刪掉這行
        document.getElementById('score').textContent = String(score).padStart(2, '0');
        nextQuestionLoop();
    });
}

window.addEventListener('load', bindTestButtonsOnce);