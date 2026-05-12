# Manual Trade Simulator

## Documentation Rule

This file is the single source of truth for the project state.

Rules for future updates:

- Every meaningful project change must be reflected here
- Old status notes should be replaced when they are no longer true
- New requests that change scope, flow, deployment, or architecture should be recorded here
- Resume work in future sessions by reading this file first

## Goal

Build a simple trading practice app for manual decision-making using historical market data.

The first focus is not automated trading and not complex strategy testing.
It is a practice tool where the user reads the chart, makes a decision, and then reveals what happened next.

## Core Idea

Use historical gold price data and replay it candle by candle.

The user should be able to:

- View a candlestick chart from a point in the past
- See only the candles up to the current moment in the simulation
- Decide whether to `Buy`, `Sell`, or `Skip`
- Reveal the next candle after making a decision
- Judge whether the prediction or trade idea was good or bad

## Product Direction

This should start as a small local web app.

Reason:

- Candlestick reading is visual
- It is easier to practice with a chart than a terminal interface
- We can later add indicators and trade management without changing the overall structure

## Version 1 Scope

Keep the first version intentionally small.

### Features

- Load historical gold candle data
- Start from a past point in time
- Show only recent candles before that point
- Hide future candles
- Let the user choose `Buy`, `Sell`, or `Skip`
- Reveal one candle at a time
- Let the user reset and start another round

### Not Included Yet

- Real money simulation
- Account balance
- Advanced order types
- Stop loss / take profit
- Moving average
- RSI
- Strategy analytics
- Multi-asset support

## Recommended Practice Mode

Start with `Prediction Mode`.

In this mode:

- The user looks at the chart
- The user predicts direction
- The next candle is revealed

This is simpler than full trade management and is a good first training step for candlestick reading.

Later we can add `Trade Mode`, where the user enters a trade and manages it across several candles.

## User Flow For MVP

1. Open the app
2. Load a random historical gold chart segment
3. Show the last 30 to 50 candles
4. User selects `Buy`, `Sell`, or `Skip`
5. User clicks `Next Candle`
6. App reveals the next candle
7. App marks the outcome or simply lets the user interpret it
8. User resets for another scenario

## Data Plan

We should eventually use real historical gold data.

Possible choices:

- `XAUUSD` candle data
- Spot gold historical OHLC data

For early development, we can begin with a small sample dataset so the app works before we connect a larger real dataset.

## Data Download Workflow

We decided to use Dukascopy-based downloadable data through the `dukascopy-node` CLI instead of manually exporting day by day from the Dukascopy website.

### Why

- It is faster than downloading one day at a time in the browser
- It supports date ranges
- It supports timeframe selection such as `h1`, `h4`, and `d1`
- It is good enough for manual direction practice

### Standard Command Pattern

```bash
npx dukascopy-node -i xauusd -from YYYY-MM-DD -to YYYY-MM-DD -t h1 -f csv
```

### Example Command Used In This Project

```bash
npx dukascopy-node -i xauusd -from 2026-01-01 -to 2026-12-05 -t h1 -f csv
```

### Actual Result From The Example

Because the requested end date was in the future relative to the current download date, the CLI downloaded only the available range up to May 12, 2026.

Actual file saved:

- [xauusd-h1-bid-2026-01-01-2026-05-12T15-34.csv](/Users/woraphu/Documents/ManualTrade-Sim/data/raw/xauusd-h1-bid-2026-01-01-2026-05-12T15-34.csv)

### Current Preferred Settings

- Instrument: `xauusd`
- Timeframe: `h1`
- Format: `csv`
- Data folder: [data/raw](/Users/woraphu/Documents/ManualTrade-Sim/data/raw)

### Future Download Notes

- If the end date is in the future, the CLI will stop at the latest available current date
- For now, use `h1` unless we explicitly decide to switch to `h4` or `d1`
- Download new source files into `data/raw`

## Build Plan

### Step 1

Create the project structure and this planning file.

### Step 2

Build a tiny local web app MVP with:

- Candlestick chart
- `Buy`, `Sell`, `Skip` buttons
- `Next Candle` button
- `Reset` button
- Sample data

### Step 3

Replace sample data with real historical gold candles.

### Step 4

Add simple scoring logic, such as:

- Correct direction
- Wrong direction
- Skip count

### Step 5

Add basic indicators:

- Moving Average
- RSI

### Step 6

Add a journal and session statistics.

### Step 7

Persist session history and settings between reloads.

### Step 8

Plan the market-data refresh workflow for the hosted app without changing the current static showcase architecture yet.

### Step 9

Maintain project state discipline by keeping deployment status, current workflow, and next-step decisions updated in this document.

## Open Decisions

These do not block the first MVP, but we should decide them later:

- What timeframe to use first: `5m`, `15m`, `1h`, or `4h`
- How to define a correct prediction
- Whether to score based on next candle only or several candles
- Whether `Skip` should affect score
- Which chart library to use
- Where to source and store historical data

## Future Hosted Data Plan

This is a future phase for the hosted version, not a blocker for the current manual-trading showcase.

### Current Hosted Behavior

- Cloud Run currently serves a static built snapshot of market data
- Historical files are prepared locally from Dukascopy source CSV
- Runtime JSON files are generated into [app/public/market-data](/Users/woraphu/Documents/ManualTrade-Sim/app/public/market-data)
- New source data does not appear in production until we refresh data and redeploy

### Why This Is Acceptable For Now

- The current goal is manual practice using historical replay
- The app does not need live execution or tick-by-tick streaming yet
- A static snapshot is enough for demo and portfolio showcase use

### Planned Next Hosted Data Step

- Keep the frontend simple and mostly static
- Move market-data JSON out of the app image in a later phase
- Add a scheduled server-side refresh flow instead of fetching live data directly in the browser

### Recommended Future Update Policy

- `D1` data refresh: once per day
- `H4` data refresh: every 4 hours
- `H1` data refresh: every hour

### Recommended Future Architecture

- Use Dukascopy historical downloads as the upstream source
- Run a scheduled backend job to pull fresh candles
- Regenerate normalized JSON files for `H1`, `H4`, and `D1`
- Store refreshed JSON in cloud storage or another hosted data location
- Let the frontend load the latest manifest and JSON without needing a full app rebuild each time

### What We Are Not Planning Yet

- Direct browser-to-Dukascopy live API calls
- Real-time tick streaming in the current frontend
- Converting the app into a live trading terminal

### Future Investigation Notes

- Verify the best free or low-cost hosted refresh path
- Compare Cloud Run Job plus Cloud Scheduler versus a simple redeploy workflow
- Decide whether production data should live in Cloud Storage, a lightweight API, or another hosted file endpoint
- Keep payload size small enough so the replay app stays fast on web

## Deployment Status

### Current Hosted Environment

- Hosting target: Cloud Run
- GCP project: `retail-bigquery-project-webapp`
- Region: `asia-southeast1`
- Service name: `manual-trade-sim`
- Public URL: [https://manual-trade-sim-863751637669.asia-southeast1.run.app](https://manual-trade-sim-863751637669.asia-southeast1.run.app)

### Current Deployment Behavior

- Cloud Run serves the built frontend as a static site
- The deployed app includes the market-data snapshot that existed at build time
- Production data is not refreshed automatically yet
- New historical candles require a new data refresh flow in a future phase

### Deployment Files Added

- [app/Dockerfile](/Users/woraphu/Documents/ManualTrade-Sim/app/Dockerfile)
- [app/server.mjs](/Users/woraphu/Documents/ManualTrade-Sim/app/server.mjs)
- [app/.dockerignore](/Users/woraphu/Documents/ManualTrade-Sim/app/.dockerignore)

### Current Deployment Workflow

1. Refresh raw data locally when needed
2. Regenerate runtime market-data JSON
3. Build the frontend
4. Deploy to Cloud Run

### Known Current Limitation

- The live app is suitable for demo and manual-practice showcase use
- It is not yet designed for automatic production data refresh

## Suggested First Technical Approach

Use a very small frontend app that runs locally in the browser.

Suggested MVP stack:

- HTML / CSS / JavaScript, or
- a lightweight React app if we want easier expansion

Because the project is empty right now, we can choose the simplest setup when we start implementation.

## Resume Notes For Future Sessions

If this session is closed and reopened, continue from:

- Build the MVP local web app
- Start with sample candle data first
- Focus only on `Prediction Mode`
- Keep the UI minimal and easy to test

## Current Status

Planning document created.

Implementation started in:

- [app](/Users/woraphu/Documents/ManualTrade-Sim/app)

Current MVP progress:

- React + Vite app scaffolded
- Local candlestick replay screen built
- Gold-only sample dataset added
- `Buy`, `Sell`, `Skip`, `Next Candle`, and `Reset Round` implemented
- Local build and browser interaction verified
- Real XAUUSD H1 CSV downloaded into the project
- App now syncs the latest raw CSV from `data/raw` into runtime market-data files
- App now loads selected timeframe data at runtime instead of bundling all candles into frontend JS
- Quick demo flow simplified so `Buy` / `Sell` reveals the next candle immediately
- Top UI compressed into a single summary bar to reduce scrolling
- Chart now shows trade annotations:
  - entry marker
  - exit marker
  - path line from entry close to revealed close
- App now supports timeframe selection:
  - `H1`
  - `H4`
  - `D1`
  - `D1` is now the default landing timeframe
- App now supports first-pass trade mode inputs:
  - stop-loss distance
  - take-profit distance
- App now supports:
  - setup date selection for the replay starting point
  - automatic setup-date application when the calendar value changes
  - a date-only setup control for all timeframes
  - a default replay setup date of March 1, 2026 for H1, H4, and D1
  - default account balance of `$100,000`
  - default lot size of `1`
  - realized and unrealized P/L updates
- Trade exit rules now use candle `high` / `low`, not just close
- Chart now shows SL and TP overlay lines during a trade
- `New Setup` behavior improved by avoiding dead flat scenarios from the raw dataset
- D1 timeframe fallback issue fixed by using a smaller future reveal window for daily data
- Chart now includes a crosshair OHLC readout similar to trading terminals
- Runtime market-data files are generated in:
  - [app/public/market-data](/Users/woraphu/Documents/ManualTrade-Sim/app/public/market-data)
- Indicator picker added:
  - Simple Moving Average with configurable period
  - RSI with configurable period and default `70/30`
- Simple Moving Average is enabled by default on page load
- Trade setup labels now clarify units:
  - `SL (Pips)`
  - `TP (Pips)`
- Replay flow now supports `Skip` again without opening a trade
- Session tracking added:
  - wins
  - losses
  - skips
  - win rate
  - realized session P/L
- Session journal added for the latest replay decisions and closed trades
- Cloud Run deployment completed for hosted showcase use
- Cloud Run live URL recorded in this document as the current hosted source
- Indicator behavior refined:
  - enabling SMA expands the visible history window to use all available pre-setup history
  - the RSI pane is intentionally smaller than the main candle pane
  - the RSI scale is pinned to a full `0-100` range so `30` and `70` stay visible by default
- Instrument label formatting refined so the symbol stays uppercase, for example:
  - `XAUUSD / Gold`
- Lower-panel layout simplified into two sections:
  - trade setup and actions
  - account and rules
- Action controls refined:
  - `New Setup` now sits on the left
  - `Next Candle` now sits on the right in the same row
- Trade feedback is now more explicit immediately after `Buy` or `Sell`:
  - a compact status strip appears under the chart
  - it shows waiting, open-trade, or closed-trade state with entry / SL / TP / P&L context
- Trade anchoring refined:
  - once a trade opens, it keeps the real setup candle timestamp instead of drifting to the newest revealed candle
- Forecast boundary added to the chart:
  - a vertical dashed divider follows the setup candle date
  - left side is labeled `Past history`
  - right side is labeled `Forecast`
  - the forecast side is lightly shaded so the prediction zone is clearer
- Replay flow refined for continuous trading:
  - once a trade closes, the latest revealed candle automatically becomes the next setup
  - `Buy` and `Sell` become available again without needing `New Setup`
  - account balance continues forward across the whole sequence
- D1 trade defaults updated:
  - default `SL (Pips)` is now `500`
  - default `TP (Pips)` is now `2000`
- Chart-trade styling refined:
  - entry and close markers now use neutral gold / sand tones instead of green, red, or blue
  - the chart keeps extra space to the right of the latest candle after each reveal
- Date input styling refined again:
  - calendar icon is larger, brighter, and pushed to the far-right edge of the field
- Account-stop rule added:
  - when balance falls to `<= 0`, `Buy` and `Sell` are disabled
  - the reset action switches to `Start New Session`
  - the restart action is visually highlighted instead of relying on extra helper text
- The old March 2 default-date confusion on `H1` and `H4` came from timezone conversion:
  - the selected replay day is now preserved in the input instead of being rewritten from the nearest candle timestamp
- A later refresh/load issue on `D1` was caused by replay validation being too strict after the SMA history expansion:
  - the app now checks only the candles actually needed for the chosen scenario window
- A later setup-date mismatch bug was caused by tying the earliest allowed setup candle to the full visible-history window:
  - setup candle selection now stays on the chosen date
  - the visible chart window simply expands backward as far as data exists before that setup candle

Next implementation goal:

- Move from the quick demo prediction mode toward a more realistic single-trade simulator with:
  - reset account action
  - richer indicator visuals and settings
  - better trade path / session stats
