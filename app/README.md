# Manual Trade Simulator App

Tiny local web app for practicing manual chart reading on historical-style gold candles.

## Current MVP

- React + Vite local frontend
- Gold-only practice mode
- Candlestick chart replay
- `Buy`, `Sell`, `Skip`
- `Next Candle` reveal
- `Reset Round`

## Current Data

The app now uses runtime market data files generated from the project raw CSV folder.

Raw source CSV files should live in:

- [../data/raw](/Users/woraphu/Documents/ManualTrade-Sim/data/raw)

Sync the latest raw CSV into runtime files with:

```bash
npm run sync:data
```

The generated runtime files are written to:

- [public/market-data](/Users/woraphu/Documents/ManualTrade-Sim/app/public/market-data)

Current source file downloaded into the project:

- [xauusd-h1-bid-2026-01-01-2026-05-12T15-34.csv](/Users/woraphu/Documents/ManualTrade-Sim/data/raw/xauusd-h1-bid-2026-01-01-2026-05-12T15-34.csv)

## Local Development

From this folder:

```bash
npm install
npm run dev
```

Then open the local Vite URL in the browser.

## Validation

These checks currently pass:

```bash
npm run lint
npm run build
```

## Suggested Next Step

Add account balance, position sizing assumptions, and manual close on top of the new runtime-loaded market data architecture.
