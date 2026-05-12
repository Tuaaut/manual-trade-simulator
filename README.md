# Manual Trade Sim

Project root for the manual trading practice simulator.

## Source Of Truth

[docs/PROJECT_PLAN.md](/Users/woraphu/Documents/ManualTrade-Sim/docs/PROJECT_PLAN.md) is the single source of truth for current status, deployment state, and next steps.

When the project changes, that document should be updated and outdated notes should be replaced.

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

Hosted deployment:

- Cloud Run URL: [https://manual-trade-sim-863751637669.asia-southeast1.run.app](https://manual-trade-sim-863751637669.asia-southeast1.run.app)

## Next Step

Persist session history and settings between reloads after the new replay journal and session stats flow.

## Future Hosted Data Note

The longer-term hosted-data refresh plan is recorded in [docs/PROJECT_PLAN.md](/Users/woraphu/Documents/ManualTrade-Sim/docs/PROJECT_PLAN.md).

Short version:

- current Cloud Run deploy serves a static snapshot of market data
- future updates should use scheduled server-side refreshes
- near-real-time browser data integration is not required for the current manual-practice showcase
