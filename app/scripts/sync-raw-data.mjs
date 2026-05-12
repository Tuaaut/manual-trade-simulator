import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const rawDataDir = path.resolve(process.cwd(), '../data/raw')
const outputDir = path.resolve(process.cwd(), 'public/market-data')
const timeframeOptions = ['h1', 'h4', 'd1']
const structuredFileNamePattern =
  /^(?<instrument>[a-z0-9]+)-(?<timeframe>[a-z0-9]+)-(?<priceType>[a-z]+)-/

function parseCsvLine(line) {
  const [timestamp, open, high, low, close] = line.split(',')
  return {
    timestamp: Number(timestamp),
    open: Number(open),
    high: Number(high),
    low: Number(low),
    close: Number(close),
  }
}

function formatTimeLabel(timestampMs, timeframe) {
  const options =
    timeframe === 'd1'
      ? {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
        }
      : {
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: false,
          timeZone: 'UTC',
        }

  return new Intl.DateTimeFormat('en-US', options).format(timestampMs)
}

function formatDateInputLabel(timestampSeconds) {
  return new Date(timestampSeconds * 1000).toISOString().slice(0, 10)
}

function parseRawFileName(fileName) {
  const match = fileName.match(structuredFileNamePattern)
  if (!match?.groups) {
    return null
  }

  return {
    instrument: match.groups.instrument,
    timeframe: match.groups.timeframe,
    priceType: match.groups.priceType,
  }
}

function isFlatCarryCandle(candle, previousCandle, nextCandle) {
  const isFlat =
    candle.open === candle.high &&
    candle.high === candle.low &&
    candle.low === candle.close
  if (!isFlat) {
    return false
  }

  const matchesPrevious = previousCandle && previousCandle.close === candle.close
  const matchesNext = nextCandle && nextCandle.close === candle.close
  return Boolean(matchesPrevious || matchesNext)
}

function sanitizeCandles(candles) {
  return candles.filter((candle, index, allCandles) => {
    const previousCandle = allCandles[index - 1]
    const nextCandle = allCandles[index + 1]
    return !isFlatCarryCandle(candle, previousCandle, nextCandle)
  })
}

function aggregateCandles(candles, timeframe) {
  if (timeframe === 'h1') {
    return candles.map((candle) => ({
      ...candle,
      timeLabel: formatTimeLabel(candle.time * 1000, timeframe),
    }))
  }

  const bucketSize = timeframe === 'h4' ? 4 * 60 * 60 : 24 * 60 * 60
  const bucketedCandles = []
  let currentBucket = null

  candles.forEach((candle) => {
    const bucketStart = Math.floor(candle.time / bucketSize) * bucketSize

    if (!currentBucket || currentBucket.time !== bucketStart) {
      if (currentBucket) {
        bucketedCandles.push(currentBucket)
      }

      currentBucket = {
        time: bucketStart,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
      }
      return
    }

    currentBucket.high = Math.max(currentBucket.high, candle.high)
    currentBucket.low = Math.min(currentBucket.low, candle.low)
    currentBucket.close = candle.close
  })

  if (currentBucket) {
    bucketedCandles.push(currentBucket)
  }

  return bucketedCandles.map((candle) => ({
    ...candle,
    timeLabel: formatTimeLabel(candle.time * 1000, timeframe),
  }))
}

const rawFiles = (await readdir(rawDataDir))
  .filter((fileName) => fileName.endsWith('.csv'))
  .sort()

if (rawFiles.length === 0) {
  throw new Error(`No CSV files found in ${rawDataDir}`)
}

const latestFileName = rawFiles.at(-1)
const latestFileMeta = parseRawFileName(latestFileName)
const sourceFileNames = latestFileMeta
  ? rawFiles.filter((fileName) => {
      const fileMeta = parseRawFileName(fileName)
      return (
        fileMeta &&
        fileMeta.instrument === latestFileMeta.instrument &&
        fileMeta.timeframe === latestFileMeta.timeframe &&
        fileMeta.priceType === latestFileMeta.priceType
      )
    })
  : rawFiles

if (sourceFileNames.length === 0) {
  throw new Error(`No compatible CSV files found in ${rawDataDir}`)
}

const mergedRowsByTimestamp = new Map()

for (const fileName of sourceFileNames) {
  const filePath = path.join(rawDataDir, fileName)
  const fileContents = await readFile(filePath, 'utf8')
  const lines = fileContents.trim().split('\n')
  const rows = lines.slice(1).filter(Boolean).map(parseCsvLine)

  if (rows.length === 0) {
    throw new Error(`No candle rows found in ${filePath}`)
  }

  for (const row of rows) {
    mergedRowsByTimestamp.set(row.timestamp, row)
  }
}

const rows = [...mergedRowsByTimestamp.values()].sort(
  (left, right) => left.timestamp - right.timestamp,
)

const baseCandles = sanitizeCandles(
  rows.map((row) => ({
    time: Math.floor(row.timestamp / 1000),
    open: row.open,
    high: row.high,
    low: row.low,
    close: row.close,
  })),
)

const sharedMetadata = {
  source: 'Dukascopy via dukascopy-node',
  instrument: latestFileMeta?.instrument === 'xauusd' ? 'XAUUSD / Gold' : 'Unknown',
  rawFileName:
    sourceFileNames.length === 1 ? sourceFileNames[0] : `${sourceFileNames.length} merged raw files`,
  rawFileNames: sourceFileNames,
  rawFileCount: sourceFileNames.length,
  mergedCandleCount: baseCandles.length,
  rangeStartDate: baseCandles[0] ? formatDateInputLabel(baseCandles[0].time) : '',
  rangeEndDate: baseCandles.at(-1)
    ? formatDateInputLabel(baseCandles.at(-1).time)
    : '',
}

await mkdir(outputDir, { recursive: true })

const manifest = {
  ...sharedMetadata,
  generatedAt: new Date().toISOString(),
  timeframes: {},
}

for (const timeframe of timeframeOptions) {
  const candles = aggregateCandles(baseCandles, timeframe)
  const payload = {
    metadata: {
      ...sharedMetadata,
      timeframe,
      candleCount: candles.length,
      rangeStart: candles[0]?.timeLabel ?? '',
      rangeEnd: candles.at(-1)?.timeLabel ?? '',
      rangeStartDate: candles[0] ? formatDateInputLabel(candles[0].time) : '',
      rangeEndDate: candles.at(-1) ? formatDateInputLabel(candles.at(-1).time) : '',
    },
    candles,
  }

  await writeFile(
    path.join(outputDir, `${timeframe}.json`),
    `${JSON.stringify(payload, null, 2)}\n`,
    'utf8',
  )

  manifest.timeframes[timeframe] = {
    file: `/market-data/${timeframe}.json`,
    candleCount: candles.length,
    rangeStart: payload.metadata.rangeStart,
    rangeEnd: payload.metadata.rangeEnd,
  }
}

await writeFile(
  path.join(outputDir, 'manifest.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
  'utf8',
)

console.log(`Synced raw source ${latestFileName}`)
console.log(`Merged source files: ${sourceFileNames.length}`)
for (const timeframe of timeframeOptions) {
  console.log(`Wrote public/market-data/${timeframe}.json`)
}
console.log('Wrote public/market-data/manifest.json')
