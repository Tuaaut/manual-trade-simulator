# Manual Trade Sim

Project root for the manual trading practice simulator.

## Structure

- [app](/Users/woraphu/Documents/ManualTrade-Sim/app)
  - local React + Vite web app
- [data/raw](/Users/woraphu/Documents/ManualTrade-Sim/data/raw)
  - downloaded source market data files such as XAUUSD CSV
- [docs/PROJECT_PLAN.md](/Users/woraphu/Documents/ManualTrade-Sim/docs/PROJECT_PLAN.md)
  - project notes, scope, and next steps
- [output](/Users/woraphu/Documents/ManualTrade-Sim/output)
  - optional generated artifacts we choose to keep
- [.playwright-cli](/Users/woraphu/Documents/ManualTrade-Sim/.playwright-cli)
  - browser testing artifacts generated during local verification

## Current Data

Real downloaded historical file:

- [xauusd-h1-bid-2026-01-01-2026-05-12T15-34.csv](/Users/woraphu/Documents/ManualTrade-Sim/data/raw/xauusd-h1-bid-2026-01-01-2026-05-12T15-34.csv)

## Current App Status

The app currently runs from:

- [app](/Users/woraphu/Documents/ManualTrade-Sim/app)

Start it with:

```bash
cd app
npm run dev
```

## Next Step

Improve the replay workflow and add simple indicators after the real CSV-based data flow is stable.
