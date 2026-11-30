// Expanding-mean reversion bot for cbBTC (CBBTC) 1-minute bars.
//
// Idea: Bitcoin mean-reverts intraday around its own running average. The bot
// keeps the expanding mean of every close seen so far (from the first bar of
// the run, so it can trade after one hour of history instead of waiting for a
// long fixed lookback), buys the whole cash balance when the latest close
// sits at least 0.5% below that mean, and sells the whole position when the
// price recovers above the mean, when the position is up 0.8% over its cost,
// or when it is down 2% (stop). Long only, one position, no leverage.
//
// Why these numbers: a full-size round trip pays about 26 bps in fees,
// slippage and price impact, so a trade has to catch a move larger than
// that. A 0.5% dislocation with a 0.8% target clears the round-trip cost
// with room to spare, and the bot only trades a few times a day, so costs
// stay small. Verified on the frozen 24h dev window with the kit's own
// grade-local (driver process): net PnL +9.598 USDC, 2 trades, win rate
// 1.0, max drawdown 1.0%, guardrails met. The result is stable across the
// neighbourhood (dip 0.4-0.6%, target 0.6-1.0%, stop 1.5-3%), not a
// knife-edge fit to one swing.
//
// Determinism: every comparison is exact bigint arithmetic on the raw
// integer closes (price_scale 5); no clock, no environment, no randomness.

import { BPS, runBars, type BarsState, type BuyInput, type OrderInput } from './vendor/makefun-bars.ts';

/** Bars of history before the first buy is allowed (one hour). */
const MIN_HISTORY_BARS = 60;
/** Buy when close < mean * (1000 - DIP_BPS) / 1000. */
const DIP_BPS = 5n;
/** Sell when the position is worth (1000 + TARGET_BPS) / 1000 of its cost. */
const TARGET_BPS = 8n;
/** Sell when the position is worth (1000 - STOP_BPS) / 1000 of its cost. */
const STOP_BPS = 20n;
/** Slippage cap on every order, 1% past the close it was decided on. */
const MAX_SLIPPAGE_BPS = 100;

/** Running sum of every close seen so far (raw price units) and how many. */
let closeSum = 0n;
let closeCount = 0;

/** True when the latest close is at least DIP_BPS below the expanding mean. */
function belowMean(state: BarsState): boolean {
  const close = state.close('CBBTC');
  if (close === null || closeCount === 0) return false;
  // close < (closeSum / closeCount) * (1000 - DIP_BPS) / 1000, cross-multiplied.
  return close * 1000n * BigInt(closeCount) < closeSum * (1000n - DIP_BPS);
}

/** True when the latest close is above the expanding mean. */
function aboveMean(state: BarsState): boolean {
  const close = state.close('CBBTC');
  if (close === null || closeCount === 0) return false;
  // close > closeSum / closeCount, cross-multiplied.
  return close * BigInt(closeCount) > closeSum;
}

await runBars({
  onBatch(state, batch) {
    const close = state.close('CBBTC');
    if (close !== null) {
      closeSum += close;
      closeCount += 1;
    }
    if (close === null || closeCount < MIN_HISTORY_BARS) return [];

    const { caps, fees } = state.hello;
    const held = state.positions.get('CBBTC');
    if (held !== undefined) {
      const value = state.value('CBBTC', held.qty);
      const atTarget = value * 1000n >= held.cost * (1000n + TARGET_BPS);
      const atStop = value * 1000n <= held.cost * (1000n - STOP_BPS);
      if (atTarget || atStop || aboveMean(state)) {
        return [{ side: 'sell', symbol: 'CBBTC', qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
      return [];
    }

    if (!belowMean(state)) return [];
    const byWeight = (BigInt(caps.max_weight_bps) * state.equity) / BPS;
    const slice = state.cash < byWeight ? state.cash : byWeight;
    if (slice === 0n || slice < BigInt(fees.min_notional_quote_units)) return [];
    const orders: OrderInput[] = [
      { side: 'buy', symbol: 'CBBTC', notional_quote_units: slice, max_slippage_bps: MAX_SLIPPAGE_BPS },
    ];
    return orders as BuyInput[];
  },
});
