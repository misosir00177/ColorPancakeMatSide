# Color Pancake - Mat Simulation (Part 2) - Handover Document

## Project Overview
This project is the "Mat Side" simulation for the "Color Pancake" game. It simulates a 3x3 physical mat grid that interacts with a main game controller (Part 1) via Firebase Realtime Database.

## Current Status (As of 2025-12-29)
- **Role**: Acts as a visual simulator and feedback display for the physical mat hardware.
- **Data Flow**:
  - **Reads**: `game_session/isGameStarted`, `game_session/current_question`, `mat_presses` (from hardware).
  - **Writes**: `game_session/current_question/gettedScore` (updates score based on logic).
  - **Simulation**: Clicking the grid cells locally **does not** write to `mat_presses` (as requested). Instead, it triggers the local logic `processMatPressLogic` directly to simulate the visual feedback and scoring without polluting the hardware data stream.

## Key Features
1.  **Firebase Integration**: Connects to Realtime Database to sync game state.
2.  **Optimistic UI**: Immediate visual feedback on click/press to reduce perceived lag.
3.  **Lag Prevention**: Implemented `resetTimeoutId` to prevent race conditions between the "clear board" animation and the arrival of a new question.
4.  **Unique Colors**: Uses a shuffle algorithm to ensure non-repeating colors on the grid for each question.
5.  **Game Over State**: Displays "Game Over" when the session ends.

## File Structure
- `index.html`: The 3x3 grid layout.
- `style.css`: Styling, including the `.processing` animation and responsive grid.
- `script.js`: Core logic.
  - `MatSimulation` class manages the state.
  - `handleCellClick`: Triggers local simulation.
  - `processMatPressLogic`: Handles scoring and UI updates (shared by local click and hardware press).
  - `handleNewQuestion`: Sets up the board with new colors.

## Recent Changes (Fixes)
- **Lag Fix**: Modified `handleNewQuestion` and `processMatPressLogic` to use `clearTimeout(this.resetTimeoutId)`. This ensures that if a new question arrives while the board is clearing (turning gray), the clear action is cancelled so the new colors persist.
- **Read-Only Simulation**: The `handleCellClick` method was updated to stop pushing data to `mat_presses`.

## Outstanding Tasks / Next Steps
- Verify the "Game Over" display persists correctly.
- Test the interaction between hardware writes to `mat_presses` and the web UI's reaction.

## Code Snippets (Crucial Logic)

### script.js - Lag Fix & Read-Only Logic
```javascript
    handleNewQuestion(data) {
        // Clear any pending board reset to prevent race conditions
        if (this.resetTimeoutId) {
            clearTimeout(this.resetTimeoutId);
            this.resetTimeoutId = null;
        }
        // ... setup colors ...
    }

    handleCellClick(cell) {
        // ... checks ...
        cell.classList.add('processing');
        // Simulate logic locally without writing to Firebase
        this.processMatPressLogic({
            matNumber: clickedIndex + 1
        });
    }
```
