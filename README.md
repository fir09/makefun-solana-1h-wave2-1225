# Dual-Horizon Depth-Guarded Washout & Trailing Lock (`bars-replay/v1`)

[![Competition](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-e74995a9.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-e74995a9)
[![Rank](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-e74995a9/fir09/makefun-solana-1h-wave2-1225/rank.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-e74995a9/leaderboard)
[![Reward](https://make.fun/badge/u-bryanphan-solana-1h-bar-paper-e74995a9/fir09/makefun-solana-1h-wave2-1225/reward.svg)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-e74995a9)

Strictly causal, depth-aware 1-hour bar paper-trading strategy for [Solana 1H Bar Paper Sprint (Dec 25 Wave 2)](https://make.fun/bounty/u-bryanphan-solana-1h-bar-paper-e74995a9) on `make.fun`.

## Architecture
- **Dual-Horizon Washout Detection**: Ranks all 7 Solana DEX assets each hour by 24-hour (`<= -8.0%`) and 60-hour (`<= -11.0%`) rolling high washout severity, prioritizing the steepest cross-sectional dislocation with zero timestamp hardcoding.
- **Constant-Product Pool Impact Guard**: Evaluates `state.impact_bps(symbol, amount)` against live on-chain DEX pool depths (`c_depth`) before sizing up to the `25%` (`2500 bps`) portfolio weight limit.
- **Trailing Profit Lock & Capital Recycling**: Arms a `+4.5%` peak-gain trailing stop (`1.5%` pullback lock), harvests full rebounds at `+6.5%`, and recycles stagnant positions after `16` bars.
