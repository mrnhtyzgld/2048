/**
 * 2048 Game - UI Manager
 */

class UIManager {
    constructor() {
        this.boardElement = null;
        this.tileContainer = null;
        this.elements = {};
        this.toastQueue = [];
        this.isProcessingToast = false;
    }

    /**
     * Initialize UI
     */
    init() {
        this.cacheElements();
        this.createTileContainer();
        this.setupEventListeners();
    }

    /**
     * Cache DOM elements
     */
    cacheElements() {
        this.elements = {
            // Board
            board: document.getElementById('game-board'),
            
            // Scores
            currentScore: document.getElementById('current-score'),
            bestScore: document.getElementById('best-score'),
            finalScore: document.getElementById('final-score'),
            
            // Info
            boardSizeDisplay: document.getElementById('board-size-display'),
            targetDisplay: document.getElementById('target-display'),
            modeDisplay: document.getElementById('mode-display'),
            
            // Buttons
            newGameBtn: document.getElementById('new-game-btn'),
            undoBtn: document.getElementById('undo-btn'),
            aiMoveBtn: document.getElementById('ai-move-btn'),
            aiAutoBtn: document.getElementById('ai-auto-btn'),
            settingsBtn: document.getElementById('settings-btn'),
            playAgainBtn: document.getElementById('play-again-btn'),
            
            // Overlays
            gameOverOverlay: document.getElementById('game-over-overlay'),
            overlayTitle: document.getElementById('overlay-title'),
            overlayMessage: document.getElementById('overlay-message'),
            
            // Modals
            settingsModal: document.getElementById('settings-modal'),
            modalBackdrop: document.getElementById('modal-backdrop'),
            modalClose: document.getElementById('modal-close'),
            saveSettingsBtn: document.getElementById('save-settings-btn'),
            resetSettingsBtn: document.getElementById('reset-settings-btn'),
            
            // Settings inputs
            boardSizeSlider: document.getElementById('board-size'),
            boardSizeValue: document.getElementById('board-size-value'),
            soundEnabled: document.getElementById('sound-enabled'),
            volumeSlider: document.getElementById('sound-volume'),
            volumeValue: document.getElementById('volume-value'),
            volumeGroup: document.getElementById('volume-group'),
            animationsEnabled: document.getElementById('animations-enabled'),
            animationSpeedGroup: document.getElementById('animation-speed-group'),
            undoEnabled: document.getElementById('undo-enabled'),
            undoLimitGroup: document.getElementById('undo-limit-group'),
            
            // Toast
            toastContainer: document.getElementById('toast-container')
        };

        this.boardElement = this.elements.board;
    }

    /**
     * Create tile container overlay
     */
    createTileContainer() {
        // Create a container for tiles that sits on top of the grid
        this.tileContainer = document.createElement('div');
        this.tileContainer.className = 'tile-container';
        this.tileContainer.style.cssText = `
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            pointer-events: none;
        `;
        this.boardElement.style.position = 'relative';
        this.boardElement.appendChild(this.tileContainer);
    }

    /**
     * Setup event listeners
     */
    setupEventListeners() {
        // Settings modal slider listeners
        if (this.elements.boardSizeSlider) {
            this.elements.boardSizeSlider.addEventListener('input', (e) => {
                const size = e.target.value;
                this.elements.boardSizeValue.textContent = `${size}×${size}`;
            });
        }

        if (this.elements.volumeSlider) {
            this.elements.volumeSlider.addEventListener('input', (e) => {
                this.elements.volumeValue.textContent = `${e.target.value}%`;
            });
        }

        // Toggle dependent settings visibility
        if (this.elements.soundEnabled) {
            this.elements.soundEnabled.addEventListener('change', (e) => {
                this.elements.volumeGroup.style.display = e.target.checked ? 'flex' : 'none';
            });
        }

        if (this.elements.animationsEnabled) {
            this.elements.animationsEnabled.addEventListener('change', (e) => {
                this.elements.animationSpeedGroup.style.display = e.target.checked ? 'flex' : 'none';
            });
        }

        if (this.elements.undoEnabled) {
            this.elements.undoEnabled.addEventListener('change', (e) => {
                this.elements.undoLimitGroup.style.display = e.target.checked ? 'flex' : 'none';
            });
        }
    }

    /**
     * Build the game board grid
     */
    buildBoard(size) {
        // Clear existing cells (but keep tile container)
        const cells = this.boardElement.querySelectorAll('.cell');
        cells.forEach(cell => cell.remove());

        // Set board size
        this.boardElement.setAttribute('data-size', size);

        // Create grid cells
        for (let i = 0; i < size * size; i++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            this.boardElement.insertBefore(cell, this.tileContainer);
        }

        // Clear tile container
        this.tileContainer.innerHTML = '';
    }

    /**
     * Render the game state
     */
    render(state) {
        this.updateScores(state.score, state.bestScore);
        this.renderTiles(state.board, state.size);
        this.updateButtons(state);
        this.updateInfo(state);
    }

    /**
     * Update score displays
     */
    updateScores(score, bestScore) {
        if (this.elements.currentScore) {
            this.animateScore(this.elements.currentScore, score);
        }
        if (this.elements.bestScore) {
            this.elements.bestScore.textContent = Utils.formatNumber(bestScore);
        }
    }

    /**
     * Animate score change
     */
    animateScore(element, newScore) {
        const currentScore = parseInt(element.textContent.replace(/,/g, ''), 10) || 0;
        
        if (newScore === currentScore) {
            return;
        }

        element.textContent = Utils.formatNumber(newScore);
        
        // Add pop animation
        element.classList.add('score-pop');
        setTimeout(() => element.classList.remove('score-pop'), 200);
    }

    /**
     * Render tiles
     */
    renderTiles(board, size) {
        // Clear existing tiles
        this.tileContainer.innerHTML = '';

        // Calculate tile dimensions
        const boardRect = this.boardElement.getBoundingClientRect();
        const gap = parseFloat(getComputedStyle(this.boardElement).gap) || 12;
        const padding = parseFloat(getComputedStyle(this.boardElement).padding) || 12;
        const tileSize = (boardRect.width - padding * 2 - gap * (size - 1)) / size;

        // Create tiles
        for (let row = 0; row < size; row++) {
            for (let col = 0; col < size; col++) {
                const tile = board[row][col];
                if (tile) {
                    this.createTileElement(tile, tileSize, gap, padding);
                }
            }
        }
    }

    /**
     * Create a tile DOM element
     */
    createTileElement(tile, tileSize, gap, padding) {
        const element = document.createElement('div');
        element.className = 'tile';
        element.setAttribute('data-value', tile.value);
        element.textContent = tile.value;

        // Super tile class for values > 2048
        if (tile.value > 2048) {
            element.classList.add('super');
        }

        // Animation classes
        if (tile.isNew) {
            element.classList.add('new');
        }
        if (tile.isMerged) {
            element.classList.add('merged');
        }

        // Calculate position
        const x = padding + tile.col * (tileSize + gap);
        const y = padding + tile.row * (tileSize + gap);

        element.style.cssText = `
            width: ${tileSize}px;
            height: ${tileSize}px;
            left: ${x}px;
            top: ${y}px;
        `;

        this.tileContainer.appendChild(element);
    }

    /**
     * Update button states
     */
    updateButtons(state) {
        if (this.elements.undoBtn) {
            this.elements.undoBtn.disabled = !state.canUndo;
        }
    }

    /**
     * Update game info display
     */
    updateInfo(state) {
        if (this.elements.boardSizeDisplay) {
            this.elements.boardSizeDisplay.textContent = `${state.size}×${state.size}`;
        }
        if (this.elements.targetDisplay) {
            const target = settingsManager.get('targetNumber');
            this.elements.targetDisplay.textContent = target === 0 ? '∞' : target;
        }
    }

    /**
     * Show game over overlay
     */
    showGameOver(isWin, score) {
        if (this.elements.gameOverOverlay) {
            this.elements.overlayTitle.textContent = isWin ? '🎉 Kazandın!' : 'Oyun Bitti!';
            this.elements.overlayMessage.innerHTML = isWin 
                ? `Tebrikler! Skor: <span id="final-score">${Utils.formatNumber(score)}</span>`
                : `Final Skor: <span id="final-score">${Utils.formatNumber(score)}</span>`;
            this.elements.gameOverOverlay.classList.add('active');

            // Play sound
            soundManager.play(isWin ? 'win' : 'lose');
        }
    }

    /**
     * Hide game over overlay
     */
    hideGameOver() {
        if (this.elements.gameOverOverlay) {
            this.elements.gameOverOverlay.classList.remove('active');
        }
    }

    /**
     * Show settings modal
     */
    showSettings() {
        settingsManager.populateModal();
        if (this.elements.settingsModal) {
            this.elements.settingsModal.classList.add('active');
        }
    }

    /**
     * Hide settings modal
     */
    hideSettings() {
        if (this.elements.settingsModal) {
            this.elements.settingsModal.classList.remove('active');
        }
    }

    /**
     * Show toast notification
     */
    showToast(message, type = 'info', duration = 3000) {
        this.toastQueue.push({ message, type, duration });
        this.processToastQueue();
    }

    /**
     * Process toast queue
     */
    processToastQueue() {
        if (this.isProcessingToast || this.toastQueue.length === 0) return;

        this.isProcessingToast = true;
        const { message, type, duration } = this.toastQueue.shift();

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <span class="toast-icon">${this.getToastIcon(type)}</span>
            <span class="toast-message">${message}</span>
        `;

        this.elements.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('exiting');
            setTimeout(() => {
                toast.remove();
                this.isProcessingToast = false;
                this.processToastQueue();
            }, 300);
        }, duration);
    }

    /**
     * Get toast icon
     */
    getToastIcon(type) {
        const icons = {
            success: '✅',
            error: '❌',
            info: 'ℹ️',
            warning: '⚠️'
        };
        return icons[type] || icons.info;
    }

    /**
     * Update AI mode display
     */
    setAIMode(isAI, isAutoPlay = false) {
        if (this.elements.modeDisplay) {
            if (isAutoPlay) {
                this.elements.modeDisplay.textContent = 'AI Otomatik';
            } else if (isAI) {
                this.elements.modeDisplay.textContent = 'AI';
            } else {
                this.elements.modeDisplay.textContent = 'Kullanıcı';
            }
        }

        if (this.elements.aiAutoBtn) {
            if (isAutoPlay) {
                this.elements.aiAutoBtn.classList.add('active');
                this.elements.aiAutoBtn.querySelector('.btn-icon').textContent = '⏸️';
            } else {
                this.elements.aiAutoBtn.classList.remove('active');
                this.elements.aiAutoBtn.querySelector('.btn-icon').textContent = '▶️';
            }
        }
    }

    /**
     * Show hint arrow
     */
    showHint(direction) {
        // Remove existing hint
        this.hideHint();

        if (!settingsManager.get('showHints')) return;

        const arrows = {
            up: '⬆️',
            down: '⬇️',
            left: '⬅️',
            right: '➡️'
        };

        const hint = document.createElement('div');
        hint.className = 'hint-arrow';
        hint.textContent = arrows[direction];
        hint.id = 'hint-arrow';

        const rect = this.boardElement.getBoundingClientRect();
        
        switch (direction) {
            case 'up':
                hint.style.left = '50%';
                hint.style.top = '-40px';
                hint.style.transform = 'translateX(-50%)';
                break;
            case 'down':
                hint.style.left = '50%';
                hint.style.bottom = '-40px';
                hint.style.transform = 'translateX(-50%)';
                break;
            case 'left':
                hint.style.left = '-40px';
                hint.style.top = '50%';
                hint.style.transform = 'translateY(-50%)';
                break;
            case 'right':
                hint.style.right = '-40px';
                hint.style.top = '50%';
                hint.style.transform = 'translateY(-50%)';
                break;
        }

        this.boardElement.parentElement.style.position = 'relative';
        this.boardElement.parentElement.appendChild(hint);
    }

    /**
     * Hide hint arrow
     */
    hideHint() {
        const existing = document.getElementById('hint-arrow');
        if (existing) existing.remove();
    }

    /**
     * Add score popup animation
     */
    addScorePopup(points, x, y) {
        const popup = document.createElement('div');
        popup.className = 'score-popup';
        popup.textContent = `+${points}`;
        popup.style.cssText = `
            position: absolute;
            left: ${x}px;
            top: ${y}px;
            color: var(--text-color);
            font-weight: bold;
            font-size: 1.2rem;
            animation: float-up 0.6s ease-out forwards;
            pointer-events: none;
            z-index: 1000;
        `;

        // Add animation keyframes if not exists
        if (!document.getElementById('score-popup-style')) {
            const style = document.createElement('style');
            style.id = 'score-popup-style';
            style.textContent = `
                @keyframes float-up {
                    0% { opacity: 1; transform: translateY(0); }
                    100% { opacity: 0; transform: translateY(-50px); }
                }
            `;
            document.head.appendChild(style);
        }

        this.boardElement.parentElement.appendChild(popup);
        setTimeout(() => popup.remove(), 600);
    }

    /**
     * Shake board animation (for invalid moves)
     */
    shakeBoard() {
        this.boardElement.classList.add('shake');
        setTimeout(() => this.boardElement.classList.remove('shake'), 500);
    }
}

// Add shake animation style
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
    .game-board.shake {
        animation: shake 0.5s ease-in-out;
    }
    
    @keyframes shake {
        0%, 100% { transform: translateX(0); }
        25% { transform: translateX(-10px); }
        50% { transform: translateX(10px); }
        75% { transform: translateX(-10px); }
    }
    
    .score-pop {
        animation: score-pop 0.2s ease-out;
    }
    
    @keyframes score-pop {
        0% { transform: scale(1); }
        50% { transform: scale(1.2); }
        100% { transform: scale(1); }
    }
`;
document.head.appendChild(shakeStyle);

// Create global UI manager instance
const ui = new UIManager();
