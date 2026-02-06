/**
 * 2048 Game - Main Application Entry Point
 * TÜM OYUN MANTIĞI BACKEND'DE - Frontend sadece UI ve API çağrıları
 */

/**
 * AI Controller - Manages AI gameplay (API-based)
 */
class AIController {
    constructor() {
        this.isAutoPlaying = false;
        this.autoPlayInterval = null;
        this.currentStrategy = 'heuristic';
        this.availableStrategies = [];
    }

    /**
     * Load available strategies from backend
     */
    async loadStrategies() {
        try {
            const response = await api.getStrategies();
            this.availableStrategies = response.strategies || [];
            return this.availableStrategies;
        } catch (error) {
            console.warn('Stratejiler yüklenemedi:', error);
            this.availableStrategies = ['random', 'corner', 'greedy', 'heuristic'];
            return this.availableStrategies;
        }
    }

    /**
     * Set current strategy
     */
    setStrategy(strategy) {
        this.currentStrategy = strategy;
    }

    /**
     * Get next move from backend AI
     */
    async getNextMove(board, score) {
        try {
            const response = await api.getAIMove(board, score, this.currentStrategy);
            return response.direction;
        } catch (error) {
            console.error('AI hamle alınamadı:', error);
            return null;
        }
    }

    /**
     * Start auto-play
     */
    startAutoPlay(game, ui, onMove) {
        if (this.isAutoPlaying) return;
        
        this.isAutoPlaying = true;
        ui.setAIMode(true, true);

        const delay = settingsManager.getAIDelay();

        const playTurn = async () => {
            if (!this.isAutoPlaying || game.isGameOver) {
                this.stopAutoPlay(ui);
                return;
            }

            const board = game.getBoardValues();
            const direction = await this.getNextMove(board, game.score);

            if (direction) {
                await onMove(direction);
            } else {
                // AI hamle bulamadı, dur
                this.stopAutoPlay(ui);
                return;
            }

            // Sonraki turı planla
            if (this.isAutoPlaying) {
                this.autoPlayInterval = setTimeout(playTurn, delay);
            }
        };

        playTurn();
    }

    /**
     * Stop auto-play
     */
    stopAutoPlay(ui) {
        this.isAutoPlaying = false;
        if (this.autoPlayInterval) {
            clearTimeout(this.autoPlayInterval);
            this.autoPlayInterval = null;
        }
        if (ui) {
            ui.setAIMode(false, false);
        }
    }

    /**
     * Toggle auto-play
     */
    toggleAutoPlay(game, ui, onMove) {
        if (this.isAutoPlaying) {
            this.stopAutoPlay(ui);
        } else {
            this.startAutoPlay(game, ui, onMove);
        }
    }

    /**
     * Make a single AI move
     */
    async makeMove(game, onMove) {
        const board = game.getBoardValues();
        const direction = await this.getNextMove(board, game.score);
        
        if (direction) {
            await onMove(direction);
            return true;
        }
        return false;
    }
}

// Create global AI controller instance
const aiController = new AIController();

class App {
    constructor() {
        this.isInitialized = false;
        this.touchStartX = 0;
        this.touchStartY = 0;
        this.isMoving = false;
    }

    /**
     * Initialize the application
     */
    async init() {
        if (this.isInitialized) return;

        // Initialize managers
        settingsManager.init();
        ui.init();

        // Check backend availability
        await this.checkBackend();

        // Load AI strategies
        await aiController.loadStrategies();

        // Setup event listeners
        this.setupEventListeners();

        // Try to load saved game or start new
        await this.loadOrStartGame();

        this.isInitialized = true;
        console.log('2048 Game initialized');
    }

    /**
     * Check if backend is available
     */
    async checkBackend() {
        const isAvailable = await api.healthCheck();
        if (isAvailable) {
            ui.showToast('Backend bağlı', 'success', 2000);
        } else {
            ui.showToast('Backend bağlantısı yok!', 'error', 5000);
        }
        return isAvailable;
    }

    /**
     * Load saved game or start new
     */
    async loadOrStartGame() {
        const size = settingsManager.get('boardSize');
        
        // Try to load saved game
        if (settingsManager.get('autoSave')) {
            const loaded = await game.loadFromStorage();
            if (loaded && game.size === size) {
                ui.buildBoard(game.size);
                ui.render(game.getState());
                ui.showToast('Oyun yüklendi', 'success', 2000);
                return;
            }
        }

        // Start new game
        await this.startNewGame(size);
    }

    /**
     * Start a new game
     */
    async startNewGame(size = null) {
        if (size === null) {
            size = settingsManager.get('boardSize');
        }

        try {
            game.targetNumber = settingsManager.get('targetNumber');
            await game.init(size);
            
            ui.buildBoard(size);
            ui.render(game.getState());
            ui.hideGameOver();
            
            // Stop AI if running
            aiController.stopAutoPlay(ui);

            soundManager.play('newTile');
        } catch (error) {
            ui.showToast('Oyun başlatılamadı: ' + error.message, 'error');
        }
    }

    /**
     * Handle move - async since it calls API
     */
    async handleMove(direction) {
        if (this.isMoving || game.isGameOver) return;

        this.isMoving = true;

        try {
            const result = await game.move(direction);

            if (result.moved) {
                soundManager.play(result.scoreGained > 0 ? 'merge' : 'move');

                // Vibrate on mobile
                if (settingsManager.get('vibrationEnabled') && result.scoreGained > 0) {
                    Utils.vibrate(50);
                }

                // Render with animation delay
                const delay = settingsManager.getAnimationDuration();
                await new Promise(resolve => setTimeout(resolve, delay));
                
                ui.render(game.getState());

                // Check game state
                if (game.isWon && !game.keepPlaying) {
                    ui.showGameOver(true, game.score);
                } else if (game.isGameOver) {
                    ui.showGameOver(false, game.score);
                    this.saveHighScore();
                }
            } else {
                // Shake animation for invalid move
                if (!game.isGameOver) {
                    ui.shakeBoard();
                }
            }
        } catch (error) {
            console.error('Hamle hatası:', error);
        } finally {
            this.isMoving = false;
        }
    }

    /**
     * Handle undo
     */
    async handleUndo() {
        const success = await game.undo();
        if (success) {
            soundManager.play('undo');
            ui.render(game.getState());
            ui.hideGameOver();
        }
    }

    /**
     * Save high score
     */
    async saveHighScore() {
        const score = game.score;
        const size = game.size;
        const highestTile = game.getHighestTile();

        // Save locally
        const leaderboard = Utils.storage.get('game2048_leaderboard', []);
        leaderboard.push({
            score,
            size,
            highestTile,
            date: new Date().toISOString()
        });
        
        // Sort and keep top 20
        leaderboard.sort((a, b) => b.score - a.score);
        leaderboard.splice(20);
        
        Utils.storage.set('game2048_leaderboard', leaderboard);

        // Try to save to backend
        try {
            await api.saveScore(score, size, highestTile);
        } catch (error) {
            console.log('Could not save score to backend');
        }
    }

    /**
     * Setup all event listeners
     */
    setupEventListeners() {
        // Keyboard controls
        document.addEventListener('keydown', this.handleKeydown.bind(this));

        // Touch controls
        const board = document.getElementById('game-board');
        board.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
        board.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
        board.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });

        // Mouse swipe for desktop
        board.addEventListener('mousedown', this.handleMouseDown.bind(this));
        document.addEventListener('mousemove', this.handleMouseMove.bind(this));
        document.addEventListener('mouseup', this.handleMouseUp.bind(this));

        // Button controls
        this.setupButtonListeners();

        // Settings modal listeners
        this.setupSettingsListeners();

        // Window events
        window.addEventListener('resize', Utils.debounce(() => {
            ui.render(game.getState());
        }, 200));

        // Before unload - save game
        window.addEventListener('beforeunload', () => {
            if (settingsManager.get('autoSave')) {
                game.saveToStorage();
            }
        });

        // Visibility change - pause AI when tab hidden
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && aiController.isAutoPlaying) {
                aiController.stopAutoPlay(ui);
            }
        });
    }

    /**
     * Handle keyboard input
     */
    handleKeydown(e) {
        // Don't handle if modal is open
        if (ui.elements.settingsModal.classList.contains('active')) {
            if (e.key === 'Escape') {
                ui.hideSettings();
            }
            return;
        }

        // Arrow keys and WASD
        const direction = Utils.getDirectionFromKey(e.code || e.key);
        if (direction) {
            e.preventDefault();
            this.handleMove(direction);
            return;
        }

        // Other shortcuts
        switch (e.key.toLowerCase()) {
            case 'n':
                if (e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    this.startNewGame();
                }
                break;
            case 'z':
                if (e.ctrlKey || e.metaKey) {
                    e.preventDefault();
                    this.handleUndo();
                }
                break;
            case 'escape':
                aiController.stopAutoPlay(ui);
                break;
        }
    }

    /**
     * Touch event handlers
     */
    handleTouchStart(e) {
        if (e.touches.length === 1) {
            this.touchStartX = e.touches[0].clientX;
            this.touchStartY = e.touches[0].clientY;
        }
    }

    handleTouchMove(e) {
        e.preventDefault(); // Prevent scrolling
    }

    handleTouchEnd(e) {
        if (e.changedTouches.length === 1) {
            const touchEndX = e.changedTouches[0].clientX;
            const touchEndY = e.changedTouches[0].clientY;
            
            const direction = Utils.getSwipeDirection(
                this.touchStartX,
                this.touchStartY,
                touchEndX,
                touchEndY,
                50 // threshold
            );

            if (direction) {
                this.handleMove(direction);
            }
        }
    }

    /**
     * Mouse swipe handlers
     */
    handleMouseDown(e) {
        this.mouseDown = true;
        this.touchStartX = e.clientX;
        this.touchStartY = e.clientY;
    }

    handleMouseMove(e) {
        // Just for potential future use
    }

    handleMouseUp(e) {
        if (this.mouseDown) {
            this.mouseDown = false;
            
            const direction = Utils.getSwipeDirection(
                this.touchStartX,
                this.touchStartY,
                e.clientX,
                e.clientY,
                30
            );

            if (direction) {
                this.handleMove(direction);
            }
        }
    }

    /**
     * Setup button event listeners
     */
    setupButtonListeners() {
        // New game
        ui.elements.newGameBtn?.addEventListener('click', () => {
            soundManager.play('click');
            this.startNewGame();
        });

        // Undo
        ui.elements.undoBtn?.addEventListener('click', () => {
            soundManager.play('click');
            this.handleUndo();
        });

        // AI single move
        ui.elements.aiMoveBtn?.addEventListener('click', async () => {
            soundManager.play('click');
            ui.setAIMode(true);
            await aiController.makeMove(game, async (dir) => await this.handleMove(dir));
            setTimeout(() => ui.setAIMode(false), 500);
        });

        // AI auto-play
        ui.elements.aiAutoBtn?.addEventListener('click', () => {
            soundManager.play('click');
            aiController.toggleAutoPlay(game, ui, async (dir) => await this.handleMove(dir));
        });

        // Settings
        ui.elements.settingsBtn?.addEventListener('click', () => {
            soundManager.play('click');
            ui.showSettings();
        });

        // Play again (from game over)
        ui.elements.playAgainBtn?.addEventListener('click', () => {
            soundManager.play('click');
            this.startNewGame();
        });
    }

    /**
     * Setup settings modal listeners
     */
    setupSettingsListeners() {
        // Close modal
        ui.elements.modalClose?.addEventListener('click', () => {
            ui.hideSettings();
        });

        ui.elements.modalBackdrop?.addEventListener('click', () => {
            ui.hideSettings();
        });

        // Save settings
        ui.elements.saveSettingsBtn?.addEventListener('click', () => {
            const newSettings = settingsManager.gatherFromModal();
            const oldBoardSize = settingsManager.get('boardSize');
            
            settingsManager.update(newSettings);
            ui.hideSettings();

            // If board size changed, start new game
            if (newSettings.boardSize !== oldBoardSize) {
                ui.showToast('Tahta boyutu değişti - Yeni oyun başlatılıyor', 'info');
                setTimeout(() => this.startNewGame(newSettings.boardSize), 1000);
            } else {
                ui.showToast('Ayarlar kaydedildi', 'success');
            }
        });

        // Reset settings
        ui.elements.resetSettingsBtn?.addEventListener('click', () => {
            settingsManager.reset();
            settingsManager.populateModal();
            ui.showToast('Ayarlar varsayılana döndürüldü', 'info');
        });
    }
}

// Create and initialize app
const app = new App();

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => app.init());
} else {
    app.init();
}
