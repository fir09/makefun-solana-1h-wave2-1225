import { runBars, type Batch, type BarsState, type OrderInput } from './vendor/makefun-bars.ts';
import { WashoutEngine } from './washout.ts';

const CFG = {
  takeProfit: 0.065,
  stopLoss: 0.075,
  trailArm: 0.045,
  trailDrop: 0.015,
  maxHoldBars: 16,
  maxImpactBps: 45n,
  slippageBps: 120,
  minNotionalUsdc: 500_000_000n,
};

const engine = new WashoutEngine(24, 60, -0.08, -0.11);

function onBatch(state: BarsState, batch: Batch): OrderInput[] {
  engine.recordBatch(state, batch);
  if (state.warmingUp) return [];

  const orders: OrderInput[] = [];
  const maxOrd = state.hello.caps.max_orders_per_bar;
  const heldSyms = [...state.positions.keys()].sort();

  for (const sym of heldSyms) {
    const hold = state.positions.get(sym)!;
    const curVal = state.value(sym, hold.qty);
    if (hold.cost <= 0n || curVal <= 0n) continue;
    const ret = Number(curVal) / Number(hold.cost) - 1;
    const symInfo = state.symbols.get(sym)!;
    const scale = 10 ** symInfo.price_scale;
    const curPx = Number(state.close(sym) ?? 0n) / scale;
    const pkPx = engine.peakClose.get(sym) ?? curPx;
    const avgPx = 1 + ret > 1e-9 ? curPx / (1 + ret) : curPx;
    const pkRet = avgPx > 0 ? pkPx / avgPx - 1 : 0;
    const trailHit = pkRet >= CFG.trailArm && curPx / pkPx - 1 <= -CFG.trailDrop;
    const heldBars = state.seq - (engine.entryBar.get(sym) ?? state.seq);

    if (ret >= CFG.takeProfit || ret <= -CFG.stopLoss || trailHit || heldBars >= CFG.maxHoldBars) {
      if (orders.length < maxOrd) {
        orders.push({ side: 'sell', symbol: sym, qty: hold.qty, max_slippage_bps: CFG.slippageBps });
      }
    }
  }

  let availCash = state.cash;
  let openCap = state.hello.caps.max_open_positions - state.positions.size;
  for (const sym of engine.rankCandidates(state)) {
    if (openCap <= 0 || orders.length >= maxOrd) break;
    const room = (state.weightRoom(sym) * 994n) / 1000n;
    let spend = room < availCash ? room : availCash;
    if (spend < CFG.minNotionalUsdc) continue;
    const imp = state.impactBps(sym, spend);
    if (imp !== null && imp > CFG.maxImpactBps) {
      spend = (spend * CFG.maxImpactBps) / imp;
    }
    if (spend < CFG.minNotionalUsdc) continue;
    orders.push({ side: 'buy', symbol: sym, notional_quote_units: spend, max_slippage_bps: CFG.slippageBps });
    engine.entryBar.set(sym, state.seq);
    availCash -= spend;
    openCap -= 1;
  }

  return orders;
}

await runBars({ onBatch });
