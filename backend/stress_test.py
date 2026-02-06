"""
2048 Stress Test - AI stratejilerini karşılaştır
Arayüz olmadan doğrudan terminal üzerinden çalışır
"""

import time
import statistics
import argparse
from typing import List, Dict, Any
from dataclasses import dataclass
from concurrent.futures import ProcessPoolExecutor, as_completed
import multiprocessing

from game_engine import GameEngine, Direction
from ai_strategies import StrategyFactory, AIStrategy


@dataclass
class GameResult:
    """Tek oyun sonucu"""
    strategy_name: str
    final_score: int
    highest_tile: int
    move_count: int
    duration: float
    won: bool


@dataclass
class StrategyStats:
    """Strateji istatistikleri"""
    name: str
    games_played: int
    wins: int
    win_rate: float
    avg_score: float
    max_score: int
    min_score: int
    std_dev: float
    avg_highest_tile: float
    max_highest_tile: int
    avg_moves: float
    avg_duration: float
    total_duration: float
    tiles_reached: Dict[int, int]  # {2048: 5, 1024: 10, ...}


def run_single_game(strategy_name: str, board_size: int = 4, target: int = 2048) -> GameResult:
    """Tek bir oyun oyna"""
    start_time = time.time()
    
    engine = GameEngine(size=board_size, target=target)
    strategy = StrategyFactory.create(strategy_name)
    
    engine.new_game()
    move_count = 0
    
    while not engine.state.is_game_over:
        direction = strategy.get_move(engine.state.board, engine.state.score)
        
        if direction is None:
            break
        
        result = engine.move(direction)
        if result.moved:
            move_count += 1
        else:
            # Geçerli bir hamle bulamadıysa, herhangi birini dene
            for d in Direction:
                result = engine.move(d)
                if result.moved:
                    move_count += 1
                    break
    
    duration = time.time() - start_time
    
    return GameResult(
        strategy_name=strategy_name,
        final_score=engine.state.score,
        highest_tile=engine.get_highest_tile(),
        move_count=move_count,
        duration=duration,
        won=engine.state.is_won
    )


def run_stress_test(
    strategies: List[str],
    games_per_strategy: int = 10,
    board_size: int = 4,
    target: int = 2048,
    parallel: bool = True
) -> Dict[str, StrategyStats]:
    """Stress test çalıştır"""
    
    results: Dict[str, List[GameResult]] = {s: [] for s in strategies}
    
    print("=" * 70)
    print("2048 AI STRESS TEST")
    print("=" * 70)
    print(f"Tahta Boyutu: {board_size}x{board_size}")
    print(f"Hedef: {target}")
    print(f"Oyun Sayısı (her strateji): {games_per_strategy}")
    print(f"Paralel Çalıştırma: {parallel}")
    print(f"Stratejiler: {', '.join(strategies)}")
    print("=" * 70)
    print()
    
    total_games = len(strategies) * games_per_strategy
    completed = 0
    
    if parallel and len(strategies) > 1:
        # Paralel çalıştırma
        max_workers = min(multiprocessing.cpu_count(), len(strategies))
        
        with ProcessPoolExecutor(max_workers=max_workers) as executor:
            futures = []
            
            for strategy in strategies:
                for i in range(games_per_strategy):
                    future = executor.submit(run_single_game, strategy, board_size, target)
                    futures.append((future, strategy, i + 1))
            
            for future, strategy, game_num in futures:
                try:
                    result = future.result(timeout=300)  # 5 dakika timeout
                    results[strategy].append(result)
                    completed += 1
                    
                    # İlerleme göster
                    progress = (completed / total_games) * 100
                    print(f"\r[{progress:5.1f}%] {strategy} oyun #{game_num}: "
                          f"Skor={result.final_score:,}, "
                          f"Max={result.highest_tile}, "
                          f"Süre={result.duration:.2f}s", end="")
                except Exception as e:
                    print(f"\n[HATA] {strategy} oyun #{game_num}: {e}")
    else:
        # Sıralı çalıştırma
        for strategy in strategies:
            print(f"\n{strategy} stratejisi test ediliyor...")
            
            for i in range(games_per_strategy):
                result = run_single_game(strategy, board_size, target)
                results[strategy].append(result)
                completed += 1
                
                progress = (completed / total_games) * 100
                print(f"\r  [{progress:5.1f}%] Oyun {i+1}/{games_per_strategy}: "
                      f"Skor={result.final_score:,}, "
                      f"Max={result.highest_tile}, "
                      f"Süre={result.duration:.2f}s", end="")
            print()
    
    print("\n")
    
    # İstatistikleri hesapla
    stats = {}
    for strategy, game_results in results.items():
        stats[strategy] = calculate_stats(strategy, game_results)
    
    return stats


def calculate_stats(strategy_name: str, results: List[GameResult]) -> StrategyStats:
    """İstatistikleri hesapla"""
    scores = [r.final_score for r in results]
    highest_tiles = [r.highest_tile for r in results]
    moves = [r.move_count for r in results]
    durations = [r.duration for r in results]
    wins = sum(1 for r in results if r.won)
    
    # Ulaşılan taşları say
    tiles_reached = {}
    for tile in [2048, 1024, 512, 256, 128]:
        tiles_reached[tile] = sum(1 for r in results if r.highest_tile >= tile)
    
    return StrategyStats(
        name=strategy_name,
        games_played=len(results),
        wins=wins,
        win_rate=(wins / len(results)) * 100 if results else 0,
        avg_score=statistics.mean(scores) if scores else 0,
        max_score=max(scores) if scores else 0,
        min_score=min(scores) if scores else 0,
        std_dev=statistics.stdev(scores) if len(scores) > 1 else 0,
        avg_highest_tile=statistics.mean(highest_tiles) if highest_tiles else 0,
        max_highest_tile=max(highest_tiles) if highest_tiles else 0,
        avg_moves=statistics.mean(moves) if moves else 0,
        avg_duration=statistics.mean(durations) if durations else 0,
        total_duration=sum(durations),
        tiles_reached=tiles_reached
    )


def print_results(stats: Dict[str, StrategyStats]):
    """Sonuçları yazdır"""
    print("=" * 70)
    print("SONUÇLAR")
    print("=" * 70)
    
    # Ortalama skora göre sırala
    sorted_stats = sorted(stats.values(), key=lambda x: x.avg_score, reverse=True)
    
    print("\n📊 SKOR SIRALAMASIZ")
    print("-" * 70)
    print(f"{'Sıra':<5} {'Strateji':<15} {'Ort. Skor':>12} {'Max Skor':>12} {'Kazanma %':>10}")
    print("-" * 70)
    
    for i, s in enumerate(sorted_stats, 1):
        print(f"{i:<5} {s.name:<15} {s.avg_score:>12,.0f} {s.max_score:>12,} {s.win_rate:>9.1f}%")
    
    print("\n📈 DETAYLI İSTATİSTİKLER")
    print("-" * 70)
    
    for s in sorted_stats:
        print(f"\n🎮 {s.name}")
        print(f"   Oyun Sayısı:      {s.games_played}")
        print(f"   Kazanma:          {s.wins}/{s.games_played} ({s.win_rate:.1f}%)")
        print(f"   Ortalama Skor:    {s.avg_score:,.0f}")
        print(f"   Max/Min Skor:     {s.max_score:,} / {s.min_score:,}")
        print(f"   Standart Sapma:   {s.std_dev:,.0f}")
        print(f"   Ort. Max Taş:     {s.avg_highest_tile:,.0f}")
        print(f"   En Yüksek Taş:    {s.max_highest_tile}")
        print(f"   Ort. Hamle:       {s.avg_moves:,.0f}")
        print(f"   Ort. Süre:        {s.avg_duration:.3f}s")
        print(f"   Toplam Süre:      {s.total_duration:.1f}s")
        print(f"   Ulaşılan Taşlar:")
        for tile, count in sorted(s.tiles_reached.items(), reverse=True):
            pct = (count / s.games_played) * 100
            bar = "█" * int(pct / 5) + "░" * (20 - int(pct / 5))
            print(f"      {tile:>5}: {bar} {count:>3} ({pct:>5.1f}%)")
    
    print("\n" + "=" * 70)
    print("KAZANAN: " + sorted_stats[0].name.upper())
    print("=" * 70)


def compare_two_strategies(strategy1: str, strategy2: str, games: int = 20, board_size: int = 4):
    """İki stratejiyi karşılaştır"""
    print(f"\n🥊 {strategy1.upper()} vs {strategy2.upper()}")
    print("-" * 50)
    
    stats = run_stress_test(
        strategies=[strategy1, strategy2],
        games_per_strategy=games,
        board_size=board_size,
        parallel=True
    )
    
    s1 = stats[strategy1]
    s2 = stats[strategy2]
    
    print(f"\n{'Metrik':<20} {strategy1:>15} {strategy2:>15}")
    print("-" * 50)
    print(f"{'Ort. Skor':<20} {s1.avg_score:>15,.0f} {s2.avg_score:>15,.0f}")
    print(f"{'Max Skor':<20} {s1.max_score:>15,} {s2.max_score:>15,}")
    print(f"{'Kazanma %':<20} {s1.win_rate:>14.1f}% {s2.win_rate:>14.1f}%")
    print(f"{'Ort. Süre':<20} {s1.avg_duration:>14.3f}s {s2.avg_duration:>14.3f}s")
    
    winner = strategy1 if s1.avg_score > s2.avg_score else strategy2
    diff = abs(s1.avg_score - s2.avg_score)
    print(f"\n🏆 Kazanan: {winner} (+{diff:,.0f} puan farkla)")


def quick_benchmark():
    """Hızlı benchmark - tüm stratejiler, az oyun"""
    strategies = list(StrategyFactory.strategies.keys())
    
    print("\n🚀 HIZLI BENCHMARK (Her strateji 5 oyun)")
    stats = run_stress_test(
        strategies=strategies,
        games_per_strategy=5,
        parallel=False  # Benchmark için sıralı
    )
    print_results(stats)


def full_benchmark(games: int = 50):
    """Tam benchmark - tüm stratejiler, çok oyun"""
    strategies = list(StrategyFactory.strategies.keys())
    
    print(f"\n🏁 TAM BENCHMARK (Her strateji {games} oyun)")
    stats = run_stress_test(
        strategies=strategies,
        games_per_strategy=games,
        parallel=True
    )
    print_results(stats)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="2048 AI Stress Test")
    
    parser.add_argument(
        "--mode",
        choices=["quick", "full", "compare", "single"],
        default="quick",
        help="Test modu"
    )
    
    parser.add_argument(
        "--strategies",
        nargs="+",
        default=None,
        help="Test edilecek stratejiler"
    )
    
    parser.add_argument(
        "--games",
        type=int,
        default=10,
        help="Oyun sayısı (her strateji için)"
    )
    
    parser.add_argument(
        "--size",
        type=int,
        default=4,
        help="Tahta boyutu"
    )
    
    parser.add_argument(
        "--list",
        action="store_true",
        help="Mevcut stratejileri listele"
    )
    
    args = parser.parse_args()
    
    if args.list:
        print("\n📋 Mevcut AI Stratejileri:")
        print("-" * 50)
        for s in StrategyFactory.list_strategies():
            print(f"  {s['name']:<15} - {s['description']}")
        print()
        exit(0)
    
    if args.mode == "quick":
        quick_benchmark()
    
    elif args.mode == "full":
        full_benchmark(args.games)
    
    elif args.mode == "compare":
        if not args.strategies or len(args.strategies) != 2:
            print("Karşılaştırma için 2 strateji belirtin: --strategies strateji1 strateji2")
            exit(1)
        compare_two_strategies(args.strategies[0], args.strategies[1], args.games, args.size)
    
    elif args.mode == "single":
        if not args.strategies:
            args.strategies = list(StrategyFactory.strategies.keys())
        
        stats = run_stress_test(
            strategies=args.strategies,
            games_per_strategy=args.games,
            board_size=args.size,
            parallel=True
        )
        print_results(stats)
