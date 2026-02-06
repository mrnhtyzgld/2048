/**
 * 2048 Game - State Holder (Frontend)
 * TÜM OYUN MANTIĞI BACKEND'DE - Bu sadece state tutar ve UI'a yansıtır
 */

class Game {
    constructor(size = 4) {
        this.size = size;
        this.board = [];
        this.score = 0;
        this.bestScore = 0;
        this.isGameOver = false;
        this.isWon = false;
        this.keepPlaying = false;
        this.canUndoFlag = false;
        this.targetNumber = 2048;
        this.eventEmitter = Utils.createEventEmitter();
        this.tileIdCounter = 0;
    }

    /**
     * Initialize a new game - API'den state alır
     */
    async init(size = null) {
        if (size !== null) {
            this.size = size;
        }
        
        try {
            const response = await api.initGame(this.size, this.targetNumber);
            this.applyState(response);
            this.bestScore = Utils.storage.get(`game2048_best_${this.size}`, 0);
            this.eventEmitter.emit('init', this.getState());
        } catch (error) {
            console.error('Oyun başlatılamadı:', error);
            throw error;
        }
    }

    /**
     * Apply state from API response
     */
    applyState(response) {
        this.score = response.score || 0;
        this.isGameOver = response.game_over || false;
        this.isWon = response.won || false;
        this.canUndoFlag = response.can_undo || false;
        
        if (response.board) {
            this.setBoardValues(response.board);
        }
        
        // Update best score
        if (this.score > this.bestScore) {
            this.bestScore = this.score;
            Utils.storage.set(`game2048_best_${this.size}`, this.bestScore);
        }
    }

    /**
     * Make a move - API'ye gönderir ve state günceller
     */
    async move(direction) {
        if (this.isGameOver && !this.keepPlaying) {
            return { moved: false };
        }

        try {
            const response = await api.makeMove(direction, this.getBoardValues(), this.score);
            
            if (response.moved) {
                // Merged tiles bilgisini oluştur
                const mergedTiles = this.findMergedTiles(response.board, response.merged_positions || []);
                
                this.applyState(response);
                
                this.eventEmitter.emit('move', {
                    direction,
                    scoreGained: response.score_gained || 0,
                    mergedTiles,
                    newTile: response.new_tile,
                    state: this.getState()
                });

                // Auto-save
                this.saveToStorage();
            }
            
            return { 
                moved: response.moved, 
                scoreGained: response.score_gained || 0 
            };
        } catch (error) {
            console.error('Hamle yapılamadı:', error);
            return { moved: false };
        }
    }

    /**
     * Find merged tiles from positions
     */
    findMergedTiles(newBoard, mergedPositions) {
        const mergedTiles = [];
        for (const pos of mergedPositions) {
            if (newBoard[pos.row] && newBoard[pos.row][pos.col]) {
                mergedTiles.push({
                    row: pos.row,
                    col: pos.col,
                    value: newBoard[pos.row][pos.col]
                });
            }
        }
        return mergedTiles;
    }

    /**
     * Undo last move - API'ye gönderir
     */
    async undo() {
        if (!this.canUndoFlag) {
            return false;
        }

        try {
            const response = await api.undo();
            
            if (response.success) {
                this.applyState(response);
                this.eventEmitter.emit('undo', this.getState());
                return true;
            }
            return false;
        } catch (error) {
            console.error('Geri alma başarısız:', error);
            return false;
        }
    }

    /**
     * Check if undo is available
     */
    canUndo() {
        return this.canUndoFlag && settingsManager.get('undoEnabled');
    }

    /**
     * Continue playing after win
     */
    continueGame() {
        this.keepPlaying = true;
        this.eventEmitter.emit('continue', this.getState());
    }

    /**
     * Get current game state
     */
    getState() {
        return {
            board: this.board.map(row => row.map(tile => tile ? { ...tile } : null)),
            score: this.score,
            bestScore: this.bestScore,
            size: this.size,
            isGameOver: this.isGameOver,
            isWon: this.isWon,
            keepPlaying: this.keepPlaying,
            canUndo: this.canUndo(),
            historyLength: 0
        };
    }

    /**
     * Create a tile object for rendering
     */
    createTile(value, row, col, options = {}) {
        return {
            id: ++this.tileIdCounter,
            value,
            row,
            col,
            isNew: options.isNew || false,
            isMerged: options.isMerged || false,
            previousPosition: options.previousPosition || null
        };
    }

    /**
     * Get board for API (just values)
     */
    getBoardValues() {
        return this.board.map(row => row.map(tile => tile ? tile.value : 0));
    }

    /**
     * Set board from API values
     */
    setBoardValues(values, mergedPositions = [], newTilePos = null) {
        const oldBoard = this.board;
        
        this.board = values.map((row, rowIndex) => 
            row.map((value, colIndex) => {
                if (value === 0) return null;
                
                const isMerged = mergedPositions.some(
                    pos => pos.row === rowIndex && pos.col === colIndex
                );
                const isNew = newTilePos && 
                    newTilePos.row === rowIndex && 
                    newTilePos.col === colIndex;
                
                return this.createTile(value, rowIndex, colIndex, {
                    isNew,
                    isMerged
                });
            })
        );
    }

    /**
     * Save game to storage
     */
    saveToStorage() {
        if (!settingsManager.get('autoSave')) return;
        
        Utils.storage.set('game2048_savedGame', {
            board: this.getBoardValues(),
            score: this.score,
            size: this.size,
            isWon: this.isWon,
            keepPlaying: this.keepPlaying
        });
    }

    /**
     * Load game from storage and sync with API
     */
    async loadFromStorage() {
        const saved = Utils.storage.get('game2048_savedGame');
        if (!saved) return false;

        try {
            // Re-init with saved size and restore state
            this.size = saved.size || 4;
            const response = await api.initGame(this.size, this.targetNumber);
            
            // Apply saved state
            this.score = saved.score || 0;
            this.isWon = saved.isWon || false;
            this.keepPlaying = saved.keepPlaying || false;
            this.isGameOver = false;
            this.setBoardValues(saved.board);
            this.bestScore = Utils.storage.get(`game2048_best_${this.size}`, 0);

            this.eventEmitter.emit('stateLoaded', this.getState());
            return true;
        } catch (error) {
            console.error('Oyun yüklenemedi:', error);
            return false;
        }
    }

    /**
     * Subscribe to events
     */
    on(event, callback) {
        return this.eventEmitter.on(event, callback);
    }

    /**
     * Get highest tile value
     */
    getHighestTile() {
        let highest = 0;
        for (let row = 0; row < this.size; row++) {
            for (let col = 0; col < this.size; col++) {
                const tile = this.board[row][col];
                if (tile && tile.value > highest) {
                    highest = tile.value;
                }
            }
        }
        return highest;
    }
}

// Create global game instance
const game = new Game();
