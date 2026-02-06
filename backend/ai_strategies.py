"""
2048 AI Strategies - Farklı çözüm algoritmaları
"""

import random
import copy
import math
from typing import List, Tuple, Optional, Callable
from abc import ABC, abstractmethod
from game_engine import GameEngine, Direction, GameState


class AIStrategy(ABC):
    """AI Strateji temel sınıfı"""
    
    name: str = "Base Strategy"
    description: str = ""
    
    @abstractmethod
    def get_move(self, board: List[List[int]], score: int = 0) -> Optional[Direction]:
        """En iyi hamleyi döndür"""
        pass
    
    def get_name(self) -> str:
        return self.name


# ============================================================
# STRATEJI 1: Random (Rastgele)
# ============================================================

class RandomStrategy(AIStrategy):
    """Rastgele geçerli hamle seç"""
    
    name = "Random"
    description = "Rastgele geçerli bir hamle seçer"
    
    def get_move(self, board: List[List[int]], score: int = 0) -> Optional[Direction]:
        engine = GameEngine(len(board))
        engine.load_state(board, score)
        valid_moves = engine.get_valid_moves()
        
        if not valid_moves:
            return None
        return random.choice(valid_moves)


# ============================================================
# STRATEJI 2: Corner (Köşe Stratejisi)
# ============================================================

class CornerStrategy(AIStrategy):
    """En büyük taşı köşede tutmaya çalış"""
    
    name = "Corner"
    description = "Sol üst köşeyi tercih eder (up > left > down > right)"
    
    def get_move(self, board: List[List[int]], score: int = 0) -> Optional[Direction]:
        # Öncelik sırası: up, left, down, right
        priority = [Direction.UP, Direction.LEFT, Direction.DOWN, Direction.RIGHT]
        
        engine = GameEngine(len(board))
        engine.load_state(board, score)
        valid_moves = engine.get_valid_moves()
        
        for direction in priority:
            if direction in valid_moves:
                return direction
        
        return None


# ============================================================
# STRATEJI 3: Greedy (Açgözlü)
# ============================================================

class GreedyStrategy(AIStrategy):
    """Her hamlede en çok puan kazandıran hamleyi seç"""
    
    name = "Greedy"
    description = "En çok puan kazandıran hamleyi seçer"
    
    def get_move(self, board: List[List[int]], score: int = 0) -> Optional[Direction]:
        best_move = None
        best_score = -1
        
        for direction in Direction:
            new_board, score_gained, moved = GameEngine.simulate_move(board, direction)
            if moved and score_gained > best_score:
                best_score = score_gained
                best_move = direction
        
        # Eğer hiç puan kazandıran hamle yoksa, corner stratejisine geç
        if best_move is None:
            return CornerStrategy().get_move(board, score)
        
        return best_move


# ============================================================
# STRATEJI 4: Heuristic (Sezgisel)
# ============================================================

class HeuristicStrategy(AIStrategy):
    """Birden fazla faktörü değerlendiren sezgisel strateji"""
    
    name = "Heuristic"
    description = "Boş hücre, monotonluk, birleştirme potansiyeli ve köşe bonusu"
    
    # Ağırlıklar
    EMPTY_WEIGHT = 2.7
    CORNER_WEIGHT = 10.0
    MONOTONICITY_WEIGHT = 3.0
    MERGE_WEIGHT = 1.0
    SMOOTHNESS_WEIGHT = 0.5
    
    def get_move(self, board: List[List[int]], score: int = 0) -> Optional[Direction]:
        best_move = None
        best_score = float('-inf')
        
        for direction in Direction:
            new_board, score_gained, moved = GameEngine.simulate_move(board, direction)
            if not moved:
                continue
            
            eval_score = self._evaluate(new_board) + score_gained * 0.1
            
            if eval_score > best_score:
                best_score = eval_score
                best_move = direction
        
        return best_move
    
    def _evaluate(self, board: List[List[int]]) -> float:
        """Tahta değerlendirme fonksiyonu"""
        score = 0.0
        size = len(board)
        
        # 1. Boş hücre sayısı
        empty_count = sum(1 for r in range(size) for c in range(size) if board[r][c] == 0)
        score += empty_count * self.EMPTY_WEIGHT
        
        # 2. Köşe bonusu (en büyük taş köşedeyse)
        max_tile = max(max(row) for row in board)
        corners = [(0, 0), (0, size-1), (size-1, 0), (size-1, size-1)]
        for r, c in corners:
            if board[r][c] == max_tile:
                score += math.log2(max_tile) * self.CORNER_WEIGHT
                break
        
        # 3. Monotonluk (satırlar ve sütunlar sıralı mı?)
        score += self._monotonicity(board) * self.MONOTONICITY_WEIGHT
        
        # 4. Birleştirme potansiyeli
        score += self._merge_potential(board) * self.MERGE_WEIGHT
        
        # 5. Düzgünlük (komşu farkları)
        score -= self._smoothness(board) * self.SMOOTHNESS_WEIGHT
        
        return score
    
    def _monotonicity(self, board: List[List[int]]) -> float:
        """Monotonluk skoru (büyükten küçüğe sıralı olma)"""
        size = len(board)
        score = 0.0
        
        # Satırlar
        for r in range(size):
            increasing = decreasing = 0
            for c in range(size - 1):
                if board[r][c] > 0 and board[r][c+1] > 0:
                    if board[r][c] >= board[r][c+1]:
                        decreasing += math.log2(board[r][c])
                    if board[r][c] <= board[r][c+1]:
                        increasing += math.log2(board[r][c+1]) if board[r][c+1] > 0 else 0
            score += max(increasing, decreasing)
        
        # Sütunlar
        for c in range(size):
            increasing = decreasing = 0
            for r in range(size - 1):
                if board[r][c] > 0 and board[r+1][c] > 0:
                    if board[r][c] >= board[r+1][c]:
                        decreasing += math.log2(board[r][c])
                    if board[r][c] <= board[r+1][c]:
                        increasing += math.log2(board[r+1][c]) if board[r+1][c] > 0 else 0
            score += max(increasing, decreasing)
        
        return score
    
    def _merge_potential(self, board: List[List[int]]) -> float:
        """Birleştirme potansiyeli"""
        size = len(board)
        score = 0.0
        
        for r in range(size):
            for c in range(size):
                if board[r][c] == 0:
                    continue
                value = board[r][c]
                # Sağ komşu
                if c < size - 1 and board[r][c+1] == value:
                    score += math.log2(value)
                # Alt komşu
                if r < size - 1 and board[r+1][c] == value:
                    score += math.log2(value)
        
        return score
    
    def _smoothness(self, board: List[List[int]]) -> float:
        """Düzgünlük (komşular arası fark - düşük iyi)"""
        size = len(board)
        smoothness = 0.0
        
        for r in range(size):
            for c in range(size):
                if board[r][c] == 0:
                    continue
                value = math.log2(board[r][c])
                # Sağ komşu
                if c < size - 1 and board[r][c+1] > 0:
                    smoothness += abs(value - math.log2(board[r][c+1]))
                # Alt komşu
                if r < size - 1 and board[r+1][c] > 0:
                    smoothness += abs(value - math.log2(board[r+1][c]))
        
        return smoothness


# ============================================================
# STRATEJI 5: Expectimax (Beklenti Maksimizasyonu)
# ============================================================

class ExpectimaxStrategy(AIStrategy):
    """Expectimax algoritması - olasılıksal ağaç arama"""
    
    name = "Expectimax"
    description = "Olasılıksal ağaç arama (derinlik=3)"
    
    def __init__(self, depth: int = 3):
        self.depth = depth
        self.heuristic = HeuristicStrategy()
    
    def get_move(self, board: List[List[int]], score: int = 0) -> Optional[Direction]:
        best_move = None
        best_score = float('-inf')
        
        for direction in Direction:
            new_board, score_gained, moved = GameEngine.simulate_move(board, direction)
            if not moved:
                continue
            
            expected_score = self._expectimax(new_board, self.depth - 1, False)
            total_score = expected_score + score_gained
            
            if total_score > best_score:
                best_score = total_score
                best_move = direction
        
        return best_move
    
    def _expectimax(self, board: List[List[int]], depth: int, is_max: bool) -> float:
        """Expectimax recursive fonksiyonu"""
        if depth == 0:
            return self.heuristic._evaluate(board)
        
        if is_max:
            # Maksimizasyon (oyuncu hamlesi)
            max_score = float('-inf')
            
            for direction in Direction:
                new_board, score_gained, moved = GameEngine.simulate_move(board, direction)
                if not moved:
                    continue
                
                score = self._expectimax(new_board, depth - 1, False) + score_gained
                max_score = max(max_score, score)
            
            return max_score if max_score != float('-inf') else self.heuristic._evaluate(board)
        
        else:
            # Beklenti (rastgele taş ekleme)
            empty_cells = [(r, c) for r in range(len(board)) for c in range(len(board)) if board[r][c] == 0]
            
            if not empty_cells:
                return self._expectimax(board, depth - 1, True)
            
            expected_score = 0.0
            
            # Her boş hücre için
            for r, c in empty_cells:
                # %90 olasılıkla 2
                new_board_2 = copy.deepcopy(board)
                new_board_2[r][c] = 2
                expected_score += 0.9 * self._expectimax(new_board_2, depth - 1, True)
                
                # %10 olasılıkla 4
                new_board_4 = copy.deepcopy(board)
                new_board_4[r][c] = 4
                expected_score += 0.1 * self._expectimax(new_board_4, depth - 1, True)
            
            return expected_score / len(empty_cells)


# ============================================================
# STRATEJI 6: Monte Carlo Tree Search (MCTS)
# ============================================================

class MCTSStrategy(AIStrategy):
    """Monte Carlo Tree Search - simülasyon tabanlı"""
    
    name = "MCTS"
    description = "Monte Carlo simülasyonu (100 oyun/hamle)"
    
    def __init__(self, simulations: int = 100):
        self.simulations = simulations
    
    def get_move(self, board: List[List[int]], score: int = 0) -> Optional[Direction]:
        move_scores = {d: 0.0 for d in Direction}
        move_counts = {d: 0 for d in Direction}
        
        for direction in Direction:
            new_board, _, moved = GameEngine.simulate_move(board, direction)
            if not moved:
                continue
            
            # Bu hamle için simülasyonlar yap
            total_score = 0
            for _ in range(self.simulations):
                final_score = self._simulate_random_game(copy.deepcopy(new_board))
                total_score += final_score
            
            move_scores[direction] = total_score
            move_counts[direction] = self.simulations
        
        # En iyi ortalama skora sahip hamleyi seç
        best_move = None
        best_avg = float('-inf')
        
        for direction in Direction:
            if move_counts[direction] > 0:
                avg = move_scores[direction] / move_counts[direction]
                if avg > best_avg:
                    best_avg = avg
                    best_move = direction
        
        return best_move
    
    def _simulate_random_game(self, board: List[List[int]]) -> int:
        """Rastgele oyun oyna ve final skoru döndür"""
        engine = GameEngine(len(board))
        engine.load_state(board, 0)
        
        moves = 0
        max_moves = 1000  # Sonsuz döngü önleme
        
        while not engine.state.is_game_over and moves < max_moves:
            valid_moves = engine.get_valid_moves()
            if not valid_moves:
                break
            
            # Ağırlıklı rastgele seçim (up ve left tercihli)
            weights = []
            for m in valid_moves:
                if m in [Direction.UP, Direction.LEFT]:
                    weights.append(2.0)
                else:
                    weights.append(1.0)
            
            total = sum(weights)
            r = random.random() * total
            cumulative = 0
            chosen = valid_moves[0]
            
            for m, w in zip(valid_moves, weights):
                cumulative += w
                if r <= cumulative:
                    chosen = m
                    break
            
            engine.move(chosen)
            moves += 1
        
        return engine.state.score


# ============================================================
# STRATEJI 7: Snake Pattern (Yılan Deseni)
# ============================================================

class SnakeStrategy(AIStrategy):
    """Yılan deseni stratejisi - taşları yılan gibi diz"""
    
    name = "Snake"
    description = "Taşları yılan deseni şeklinde sıralar"
    
    def __init__(self):
        self.heuristic = HeuristicStrategy()
    
    def get_move(self, board: List[List[int]], score: int = 0) -> Optional[Direction]:
        best_move = None
        best_score = float('-inf')
        
        for direction in Direction:
            new_board, score_gained, moved = GameEngine.simulate_move(board, direction)
            if not moved:
                continue
            
            eval_score = self._evaluate_snake(new_board) + score_gained * 0.1
            
            if eval_score > best_score:
                best_score = eval_score
                best_move = direction
        
        return best_move
    
    def _evaluate_snake(self, board: List[List[int]]) -> float:
        """Yılan deseni değerlendirmesi"""
        size = len(board)
        score = 0.0
        
        # Yılan deseni ağırlık matrisi
        # Sol üstten başlayıp yılan gibi gidiyor
        weights = self._generate_snake_weights(size)
        
        for r in range(size):
            for c in range(size):
                if board[r][c] > 0:
                    score += math.log2(board[r][c]) * weights[r][c]
        
        # Boş hücre bonusu
        empty_count = sum(1 for r in range(size) for c in range(size) if board[r][c] == 0)
        score += empty_count * 2.5
        
        return score
    
    def _generate_snake_weights(self, size: int) -> List[List[float]]:
        """Yılan deseni ağırlıkları oluştur"""
        weights = [[0.0] * size for _ in range(size)]
        value = size * size
        
        for r in range(size):
            cols = range(size) if r % 2 == 0 else range(size - 1, -1, -1)
            for c in cols:
                weights[r][c] = value
                value -= 1
        
        return weights


# ============================================================
# Strateji Fabrikası
# ============================================================

class StrategyFactory:
    """AI Strateji fabrikası"""
    
    strategies = {
        "random": RandomStrategy,
        "corner": CornerStrategy,
        "greedy": GreedyStrategy,
        "heuristic": HeuristicStrategy,
        "expectimax": ExpectimaxStrategy,
        "mcts": MCTSStrategy,
        "snake": SnakeStrategy,
    }
    
    @classmethod
    def create(cls, name: str, **kwargs) -> AIStrategy:
        """Strateji oluştur"""
        if name not in cls.strategies:
            raise ValueError(f"Unknown strategy: {name}. Available: {list(cls.strategies.keys())}")
        return cls.strategies[name](**kwargs)
    
    @classmethod
    def list_strategies(cls) -> List[dict]:
        """Tüm stratejileri listele"""
        result = []
        for name, strategy_class in cls.strategies.items():
            instance = strategy_class()
            result.append({
                "name": name,
                "display_name": instance.name,
                "description": instance.description
            })
        return result
