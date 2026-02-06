"""
2048 Game Backend - Full Implementation
Tüm oyun mantığı Python'da
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import json
import os
from datetime import datetime

from game_engine import GameEngine, Direction, GameState
from ai_strategies import StrategyFactory

app = FastAPI(
    title="2048 Game API",
    description="2048 oyunu için AI destekli backend - Tüm mantık sunucu tarafında",
    version="2.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============ Root Endpoint ============

@app.get("/")
async def root():
    """API Bilgisi"""
    return {
        "name": "2048 Game API",
        "version": "2.0.0",
        "docs": "/docs",
        "health": "/api/health",
        "message": "Oyunu http://localhost:8080 adresinden açın"
    }


# ============ In-Memory Game Sessions ============
# Production'da Redis veya veritabanı kullanılmalı

game_sessions: Dict[str, GameEngine] = {}
leaderboard: List[Dict[str, Any]] = []
stats = {
    "total_games": 0,
    "total_moves": 0,
    "highest_score": 0,
    "highest_tile": 0
}

# Leaderboard dosyası
LEADERBOARD_FILE = "/app/data/leaderboard.json"

def load_leaderboard():
    global leaderboard
    try:
        if os.path.exists(LEADERBOARD_FILE):
            with open(LEADERBOARD_FILE, 'r') as f:
                leaderboard = json.load(f)
    except:
        leaderboard = []

def save_leaderboard():
    try:
        os.makedirs(os.path.dirname(LEADERBOARD_FILE), exist_ok=True)
        with open(LEADERBOARD_FILE, 'w') as f:
            json.dump(leaderboard, f)
    except:
        pass

load_leaderboard()

# ============ Request/Response Models ============

class GameInitRequest(BaseModel):
    size: int = 4
    target: int = 2048
    session_id: Optional[str] = None

class GameInitResponse(BaseModel):
    session_id: str
    board: List[List[int]]
    score: int
    size: int
    is_game_over: bool
    is_won: bool

class MoveRequest(BaseModel):
    session_id: Optional[str] = None
    board: Optional[List[List[int]]] = None
    direction: str
    score: int = 0

class MoveResponse(BaseModel):
    board: List[List[int]]
    score: int
    score_gained: int
    moved: bool
    is_game_over: bool
    is_won: bool
    new_tile: Optional[Dict[str, int]] = None
    merged_positions: List[Dict[str, int]]

class UndoRequest(BaseModel):
    session_id: Optional[str] = None
    board: Optional[List[List[int]]] = None
    score: int = 0

class UndoResponse(BaseModel):
    success: bool
    board: List[List[int]]
    score: int
    is_game_over: bool
    is_won: bool

class AIMoveRequest(BaseModel):
    session_id: Optional[str] = None
    board: Optional[List[List[int]]] = None
    score: int = 0
    strategy: str = "heuristic"

class AIMoveResponse(BaseModel):
    direction: Optional[str]
    strategy: str

class AIAutoPlayRequest(BaseModel):
    board: List[List[int]]
    strategy: str = "heuristic"
    max_moves: int = 1000

class AIAutoPlayResponse(BaseModel):
    final_board: List[List[int]]
    final_score: int
    highest_tile: int
    move_count: int
    won: bool
    moves: List[str]

class ScoreRequest(BaseModel):
    score: int
    size: int
    highest_tile: int
    name: str = "Anonymous"

class ValidMovesRequest(BaseModel):
    board: List[List[int]]

class ValidMovesResponse(BaseModel):
    valid_moves: List[str]

# ============ Endpoints ============

@app.get("/api/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "ok",
        "message": "2048 API is running",
        "version": "2.0.0"
    }


@app.post("/api/game/init", response_model=GameInitResponse)
async def init_game(request: GameInitRequest):
    """Yeni oyun başlat"""
    global stats
    
    # Session ID oluştur
    session_id = request.session_id or f"game_{datetime.now().timestamp()}"
    
    # Yeni oyun motoru oluştur
    engine = GameEngine(size=request.size, target=request.target)
    state = engine.new_game()
    
    # Session'ı kaydet
    game_sessions[session_id] = engine
    
    # İstatistikleri güncelle
    stats["total_games"] += 1
    
    return GameInitResponse(
        session_id=session_id,
        board=state.board,
        score=state.score,
        size=state.size,
        is_game_over=state.is_game_over,
        is_won=state.is_won
    )


@app.post("/api/game/move", response_model=MoveResponse)
async def make_move(request: MoveRequest):
    """Hamle yap"""
    global stats
    
    # Yön kontrolü
    try:
        direction = Direction(request.direction)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid direction: {request.direction}")
    
    # Motor al veya oluştur
    if request.session_id and request.session_id in game_sessions:
        engine = game_sessions[request.session_id]
    elif request.board:
        engine = GameEngine(len(request.board))
        engine.load_state(request.board, request.score)
    else:
        raise HTTPException(status_code=400, detail="session_id or board required")
    
    # Hamle yap
    result = engine.move(direction)
    state = engine.state
    
    # İstatistikleri güncelle
    if result.moved:
        stats["total_moves"] += 1
        if state.score > stats["highest_score"]:
            stats["highest_score"] = state.score
        highest = engine.get_highest_tile()
        if highest > stats["highest_tile"]:
            stats["highest_tile"] = highest
    
    # Yeni taş bilgisi
    new_tile = None
    if result.new_tile:
        new_tile = {
            "row": result.new_tile[0],
            "col": result.new_tile[1],
            "value": result.new_tile[2]
        }
    
    # Birleşme pozisyonları
    merged = [{"row": r, "col": c} for r, c in result.merged_positions]
    
    return MoveResponse(
        board=state.board,
        score=state.score,
        score_gained=result.score_gained,
        moved=result.moved,
        is_game_over=state.is_game_over,
        is_won=state.is_won,
        new_tile=new_tile,
        merged_positions=merged
    )


@app.post("/api/game/undo", response_model=UndoResponse)
async def undo_move(request: UndoRequest):
    """Geri al"""
    if request.session_id and request.session_id in game_sessions:
        engine = game_sessions[request.session_id]
    else:
        raise HTTPException(status_code=400, detail="Valid session_id required for undo")
    
    success = engine.undo()
    state = engine.state
    
    return UndoResponse(
        success=success,
        board=state.board,
        score=state.score,
        is_game_over=state.is_game_over,
        is_won=state.is_won
    )


@app.post("/api/game/valid-moves", response_model=ValidMovesResponse)
async def get_valid_moves(request: ValidMovesRequest):
    """Geçerli hamleleri döndür"""
    engine = GameEngine(len(request.board))
    engine.load_state(request.board, 0)
    
    valid = engine.get_valid_moves()
    
    return ValidMovesResponse(
        valid_moves=[d.value for d in valid]
    )


@app.post("/api/ai/move", response_model=AIMoveResponse)
async def get_ai_move(request: AIMoveRequest):
    """AI hamle önerisi al"""
    # Board al
    if request.session_id and request.session_id in game_sessions:
        board = game_sessions[request.session_id].state.board
        score = game_sessions[request.session_id].state.score
    elif request.board:
        board = request.board
        score = request.score
    else:
        raise HTTPException(status_code=400, detail="session_id or board required")
    
    # Strateji oluştur
    try:
        strategy = StrategyFactory.create(request.strategy)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    
    # Hamle al
    direction = strategy.get_move(board, score)
    
    return AIMoveResponse(
        direction=direction.value if direction else None,
        strategy=request.strategy
    )


@app.post("/api/ai/auto-play", response_model=AIAutoPlayResponse)
async def ai_auto_play(request: AIAutoPlayRequest):
    """AI ile oyunu otomatik oyna"""
    try:
        strategy = StrategyFactory.create(request.strategy)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    
    engine = GameEngine(len(request.board))
    engine.load_state(request.board, 0)
    
    moves = []
    move_count = 0
    
    while not engine.state.is_game_over and move_count < request.max_moves:
        direction = strategy.get_move(engine.state.board, engine.state.score)
        
        if direction is None:
            break
        
        result = engine.move(direction)
        if result.moved:
            moves.append(direction.value)
            move_count += 1
        else:
            # Geçersiz hamle, başka dene
            for d in Direction:
                result = engine.move(d)
                if result.moved:
                    moves.append(d.value)
                    move_count += 1
                    break
            else:
                break
    
    return AIAutoPlayResponse(
        final_board=engine.state.board,
        final_score=engine.state.score,
        highest_tile=engine.get_highest_tile(),
        move_count=move_count,
        won=engine.state.is_won,
        moves=moves
    )


@app.get("/api/ai/strategies")
async def list_strategies():
    """Mevcut AI stratejilerini listele"""
    return {
        "strategies": StrategyFactory.list_strategies()
    }


@app.post("/api/scores")
async def save_score(request: ScoreRequest):
    """Skor kaydet"""
    global leaderboard
    
    entry = {
        "name": request.name,
        "score": request.score,
        "size": request.size,
        "highest_tile": request.highest_tile,
        "date": datetime.now().isoformat()
    }
    
    leaderboard.append(entry)
    leaderboard.sort(key=lambda x: x["score"], reverse=True)
    leaderboard = leaderboard[:100]  # En fazla 100 kayıt tut
    
    save_leaderboard()
    
    return {"success": True, "rank": leaderboard.index(entry) + 1}


@app.get("/api/leaderboard")
async def get_leaderboard(size: int = 0, limit: int = 10):
    """Skor tablosu"""
    filtered = leaderboard
    
    if size > 0:
        filtered = [e for e in leaderboard if e["size"] == size]
    
    return {
        "entries": filtered[:limit],
        "total": len(filtered)
    }


@app.get("/api/stats")
async def get_stats():
    """İstatistikler"""
    return stats


@app.delete("/api/game/{session_id}")
async def delete_session(session_id: str):
    """Oyun oturumunu sil"""
    if session_id in game_sessions:
        del game_sessions[session_id]
        return {"success": True}
    raise HTTPException(status_code=404, detail="Session not found")


# ============ Run Server ============

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
