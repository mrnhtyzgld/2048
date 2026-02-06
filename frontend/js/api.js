/**
 * 2048 Game - API Client
 * TÜM OYUN MANTIĞI BACKEND'DE - Frontend sadece görüntüleme yapar
 */

class APIClient {
    constructor() {
        this.baseURL = '/api';
        this.timeout = 30000;
        this.sessionId = null;
    }

    /**
     * Make HTTP request
     */
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        
        const config = {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        };

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.timeout);

            const response = await fetch(url, {
                ...config,
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                const error = await response.json().catch(() => ({ detail: 'Unknown error' }));
                throw new Error(error.detail || error.message || `HTTP ${response.status}`);
            }

            return await response.json();
        } catch (error) {
            if (error.name === 'AbortError') {
                throw new Error('İstek zaman aşımına uğradı');
            }
            throw error;
        }
    }

    /**
     * GET request
     */
    async get(endpoint) {
        return this.request(endpoint, { method: 'GET' });
    }

    /**
     * POST request
     */
    async post(endpoint, data) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    /**
     * Initialize a new game
     */
    async initGame(size = 4, target = 2048) {
        const response = await this.post('/game/init', { 
            size, 
            target,
            session_id: this.sessionId 
        });
        this.sessionId = response.session_id;
        return response;
    }

    /**
     * Make a move
     */
    async makeMove(direction, board = null, score = 0) {
        const data = {
            direction,
            score
        };
        
        if (this.sessionId) {
            data.session_id = this.sessionId;
        } else if (board) {
            data.board = board;
        }
        
        return this.post('/game/move', data);
    }

    /**
     * Undo last move
     */
    async undo() {
        if (!this.sessionId) {
            throw new Error('Geri alma için aktif oturum gerekli');
        }
        return this.post('/game/undo', { session_id: this.sessionId });
    }

    /**
     * Get valid moves for a board
     */
    async getValidMoves(board) {
        return this.post('/game/valid-moves', { board });
    }

    /**
     * Get AI move suggestion
     */
    async getAIMove(board = null, score = 0, strategy = 'heuristic') {
        const data = { score, strategy };
        
        if (this.sessionId) {
            data.session_id = this.sessionId;
        } else if (board) {
            data.board = board;
        }
        
        return this.post('/ai/move', data);
    }

    /**
     * Auto-play with AI
     */
    async aiAutoPlay(board, strategy = 'heuristic', maxMoves = 1000) {
        return this.post('/ai/auto-play', {
            board,
            strategy,
            max_moves: maxMoves
        });
    }

    /**
     * Get available AI strategies
     */
    async getStrategies() {
        return this.get('/ai/strategies');
    }

    /**
     * Save high score
     */
    async saveScore(score, size, highestTile, name = 'Anonymous') {
        return this.post('/scores', {
            score,
            size,
            highest_tile: highestTile,
            name
        });
    }

    /**
     * Get leaderboard
     */
    async getLeaderboard(size = 0, limit = 10) {
        return this.get(`/leaderboard?size=${size}&limit=${limit}`);
    }

    /**
     * Get game statistics
     */
    async getStats() {
        return this.get('/stats');
    }

    /**
     * Health check
     */
    async healthCheck() {
        try {
            const response = await this.get('/health');
            return response.status === 'ok';
        } catch {
            return false;
        }
    }

    /**
     * Delete session
     */
    async deleteSession() {
        if (this.sessionId) {
            try {
                await this.request(`/game/${this.sessionId}`, { method: 'DELETE' });
            } catch {
                // Ignore
            }
            this.sessionId = null;
        }
    }
}

// Create global API client instance
const api = new APIClient();
