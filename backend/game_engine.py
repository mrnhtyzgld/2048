"""
2048 Game Engine - Tüm oyun mantığı burada
"""

import random
import copy
from typing import List, Tuple, Optional, Dict, Any
from dataclasses import dataclass, field
from enum import Enum


class Direction(str, Enum):
    UP = "up"
    DOWN = "down"
    LEFT = "left"
    RIGHT = "right"


@dataclass
class MoveResult:
    """Hamle sonucu"""
    moved: bool
    score_gained: int
    merged_positions: List[Tuple[int, int]]
    new_tile: Optional[Tuple[int, int, int]] = None  # (row, col, value)


@dataclass
class GameState:
    """Oyun durumu"""
    board: List[List[int]]
    score: int
    size: int
    is_game_over: bool = False
    is_won: bool = False
    history: List[Dict[str, Any]] = field(default_factory=list)
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "board": self.board,
            "score": self.score,
            "size": self.size,
            "is_game_over": self.is_game_over,
            "is_won": self.is_won,
            "history_length": len(self.history)
        }


class GameEngine:
    """2048 Oyun Motoru"""
    
    def __init__(self, size: int = 4, target: int = 2048):
        self.size = size
        self.target = target
        self.state: Optional[GameState] = None
    
    def new_game(self) -> GameState:
        """Yeni oyun başlat"""
        board = [[0] * self.size for _ in range(self.size)]
        self.state = GameState(
            board=board,
            score=0,
            size=self.size,
            history=[]
        )
        
        # İki başlangıç taşı ekle
        self._add_random_tile()
        self._add_random_tile()
        
        return self.state
    
    def load_state(self, board: List[List[int]], score: int = 0) -> GameState:
        """Mevcut durumu yükle"""
        self.size = len(board)
        self.state = GameState(
            board=copy.deepcopy(board),
            score=score,
            size=self.size,
            history=[]
        )
        self._check_game_state()
        return self.state
    
    def move(self, direction: Direction) -> MoveResult:
        """Hamle yap"""
        if self.state is None:
            raise ValueError("Oyun başlatılmamış")
        
        if self.state.is_game_over:
            return MoveResult(moved=False, score_gained=0, merged_positions=[])
        
        # Geçmişe kaydet
        self._save_to_history()
        
        # Hamleyi uygula
        result = self._apply_move(direction)
        
        if result.moved:
            # Yeni taş ekle
            new_tile = self._add_random_tile()
            if new_tile:
                result.new_tile = new_tile
            
            # Oyun durumunu kontrol et
            self._check_game_state()
        else:
            # Hamle yapılmadıysa geçmişten çıkar
            if self.state.history:
                self.state.history.pop()
        
        return result
    
    def undo(self) -> bool:
        """Geri al"""
        if not self.state or not self.state.history:
            return False
        
        previous = self.state.history.pop()
        self.state.board = previous["board"]
        self.state.score = previous["score"]
        self.state.is_game_over = False
        self.state.is_won = previous.get("is_won", False)
        
        return True
    
    def get_valid_moves(self) -> List[Direction]:
        """Geçerli hamleleri döndür"""
        if not self.state:
            return []
        
        valid = []
        for direction in Direction:
            if self._can_move(direction):
                valid.append(direction)
        return valid
    
    def _apply_move(self, direction: Direction) -> MoveResult:
        """Hamleyi uygula (internal)"""
        board = self.state.board
        size = self.size
        moved = False
        score_gained = 0
        merged_positions = []
        
        # Yön vektörü ve traversal sırası
        vectors = {
            Direction.UP: (-1, 0),
            Direction.DOWN: (1, 0),
            Direction.LEFT: (0, -1),
            Direction.RIGHT: (0, 1)
        }
        
        vector = vectors[direction]
        
        # Traversal sırasını belirle
        rows = list(range(size))
        cols = list(range(size))
        
        if direction == Direction.DOWN:
            rows = list(reversed(rows))
        if direction == Direction.RIGHT:
            cols = list(reversed(cols))
        
        # Birleşme takibi (her taş sadece bir kez birleşebilir)
        merged = [[False] * size for _ in range(size)]
        
        for row in rows:
            for col in cols:
                if board[row][col] == 0:
                    continue
                
                value = board[row][col]
                current_row, current_col = row, col
                
                # En uzak boş konumu bul
                while True:
                    next_row = current_row + vector[0]
                    next_col = current_col + vector[1]
                    
                    if not (0 <= next_row < size and 0 <= next_col < size):
                        break
                    
                    if board[next_row][next_col] == 0:
                        # Boş hücreye git
                        current_row, current_col = next_row, next_col
                    elif board[next_row][next_col] == value and not merged[next_row][next_col]:
                        # Birleştir
                        current_row, current_col = next_row, next_col
                        break
                    else:
                        break
                
                # Hareket veya birleşme var mı?
                if current_row != row or current_col != col:
                    moved = True
                    
                    if board[current_row][current_col] == value:
                        # Birleşme
                        new_value = value * 2
                        board[current_row][current_col] = new_value
                        board[row][col] = 0
                        merged[current_row][current_col] = True
                        score_gained += new_value
                        merged_positions.append((current_row, current_col))
                        
                        # Kazanma kontrolü
                        if new_value >= self.target and self.target > 0:
                            self.state.is_won = True
                    else:
                        # Sadece hareket
                        board[current_row][current_col] = value
                        board[row][col] = 0
        
        self.state.score += score_gained
        return MoveResult(
            moved=moved,
            score_gained=score_gained,
            merged_positions=merged_positions
        )
    
    def _can_move(self, direction: Direction) -> bool:
        """Bu yönde hareket yapılabilir mi?"""
        # Geçici kopya üzerinde dene
        temp_engine = GameEngine(self.size, self.target)
        temp_engine.state = GameState(
            board=copy.deepcopy(self.state.board),
            score=self.state.score,
            size=self.size
        )
        result = temp_engine._apply_move(direction)
        return result.moved
    
    def _add_random_tile(self) -> Optional[Tuple[int, int, int]]:
        """Rastgele taş ekle"""
        empty_cells = self._get_empty_cells()
        if not empty_cells:
            return None
        
        row, col = random.choice(empty_cells)
        value = 2 if random.random() < 0.9 else 4
        self.state.board[row][col] = value
        
        return (row, col, value)
    
    def _get_empty_cells(self) -> List[Tuple[int, int]]:
        """Boş hücreleri bul"""
        empty = []
        for r in range(self.size):
            for c in range(self.size):
                if self.state.board[r][c] == 0:
                    empty.append((r, c))
        return empty
    
    def _check_game_state(self):
        """Oyun durumunu kontrol et"""
        # Boş hücre var mı?
        if self._get_empty_cells():
            return
        
        # Birleştirme mümkün mü?
        for r in range(self.size):
            for c in range(self.size):
                value = self.state.board[r][c]
                # Sağ komşu
                if c < self.size - 1 and self.state.board[r][c + 1] == value:
                    return
                # Alt komşu
                if r < self.size - 1 and self.state.board[r + 1][c] == value:
                    return
        
        # Hiçbir hareket mümkün değil
        self.state.is_game_over = True
    
    def _save_to_history(self):
        """Mevcut durumu geçmişe kaydet"""
        self.state.history.append({
            "board": copy.deepcopy(self.state.board),
            "score": self.state.score,
            "is_won": self.state.is_won
        })
    
    def get_highest_tile(self) -> int:
        """En yüksek taşı döndür"""
        if not self.state:
            return 0
        return max(max(row) for row in self.state.board)
    
    @staticmethod
    def simulate_move(board: List[List[int]], direction: Direction) -> Tuple[List[List[int]], int, bool]:
        """
        Hamleyi simüle et (board'u değiştirmeden)
        Returns: (new_board, score_gained, moved)
        """
        engine = GameEngine(len(board))
        engine.load_state(board, 0)
        result = engine._apply_move(direction)
        return engine.state.board, result.score_gained, result.moved
