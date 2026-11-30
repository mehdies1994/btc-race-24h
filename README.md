[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/mehdies1994/btc-race-24h/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/mehdies1994/btc-race-24h/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

# BTC 24h race bot — expanding-mean reversion

Entry for the [BTC 24h race](https://make.fun/bounty/btc-race-24h-20261130-0200) on make.fun: race a BTC trading bot
live for 24 hours. Free entry, $100 pot, $20 for first place.

## How it works

The harness sends a `hello` line, then one `batch` per minute, each carrying
one 1-minute bar of cbBTC (CBBTC) priced in dollars. The bot answers each
batch with its `orders` (buys and sells), which fill at the next bar's open.

Strategy: expanding-mean reversion, long only, one position.

- Keep the expanding mean of every close seen so far (trading starts after
  60 bars of history).
- Buy the whole cash balance when the latest close is at least 0.5% below
  that mean.
- Sell the whole position when the price recovers above the mean, when the
  position is up 0.8% over its cost, or when it is down 2% (stop).

Every comparison is exact bigint arithmetic on the raw integer closes; no
clock, no environment, no randomness — two runs on the same bars give the
same orders.

## Files

- `main.ts` — the bot (Node 22, runs as `node main.ts`)
- `vendor/makefun-bars.ts` — byte-identical copy of the kit's
  `sdk/makefun-bars.ts` shim, which owns the wire protocol
- `LICENSE` — MIT

## Dev result

Local grade on the frozen 24h dev window (1,440 bars) via the kit CLI:

- net PnL: **+9.598 USDC** (kit `grade-local`, driver process, commit
  0c7a358) — 2 trades, win rate 1.0, max drawdown 1.0%, guardrails met
  (a scratch backtest of the same rules gave +10.47 USDC; the kit grade is
  authoritative)
