import type { Batch, BarsState } from './vendor/makefun-bars.ts';

export class WashoutEngine {
  readonly shortWin: number;
  readonly longWin: number;
  readonly shortDip: number;
  readonly longDip: number;
  readonly highs = new Map<string, number[]>();
  readonly closes = new Map<string, number[]>();
  readonly entryBar = new Map<string, number>();
  readonly peakClose = new Map<string, number>();

  constructor(shortWin = 24, longWin = 60, shortDip = -0.08, longDip = -0.11) {
    this.shortWin = shortWin;
    this.longWin = longWin;
    this.shortDip = shortDip;
    this.longDip = longDip;
  }

  recordBatch(state: BarsState, batch: Batch): void {
    for (const bar of batch.bars) {
      const symInfo = state.symbols.get(bar.symbol);
      if (!symInfo) continue;
      const scale = 10 ** symInfo.price_scale;
      const hi = Number(bar.h) / scale;
      const cl = Number(bar.c) / scale;
      const hs = this.highs.get(bar.symbol) ?? [];
      const cs = this.closes.get(bar.symbol) ?? [];
      hs.push(hi);
      cs.push(cl);
      this.highs.set(bar.symbol, hs);
      this.closes.set(bar.symbol, cs);
      if (state.positions.has(bar.symbol)) {
        const prev = this.peakClose.get(bar.symbol) ?? cl;
        if (cl > prev) this.peakClose.set(bar.symbol, cl);
      } else {
        this.peakClose.delete(bar.symbol);
        this.entryBar.delete(bar.symbol);
      }
    }
  }

  rankCandidates(state: BarsState): string[] {
    const ranked: { sev: number; sym: string }[] = [];
    const symbols = [...state.symbols.keys()].sort();
    for (const sym of symbols) {
      if (state.positions.has(sym)) continue;
      const hs = this.highs.get(sym) ?? [];
      const cs = this.closes.get(sym) ?? [];
      if (cs.length < this.shortWin + 1) continue;
      const cur = cs[cs.length - 1]!;
      let hiS = 0;
      for (let i = hs.length - (this.shortWin + 1); i < hs.length; i++) if (hs[i]! > hiS) hiS = hs[i]!;
      const ddS = hiS > 0 ? cur / hiS - 1 : 0;
      const spanL = Math.min(hs.length, this.longWin + 1);
      let hiL = 0;
      for (let i = hs.length - spanL; i < hs.length; i++) if (hs[i]! > hiL) hiL = hs[i]!;
      const ddL = hiL > 0 ? cur / hiL - 1 : 0;
      if (ddS <= this.shortDip || ddL <= this.longDip) {
        ranked.push({ sev: Math.min(ddS, ddL * 0.72), sym });
      }
    }
    ranked.sort((a, b) => (a.sev !== b.sev ? a.sev - b.sev : a.sym.localeCompare(b.sym)));
    return ranked.map((r) => r.sym);
  }
}
