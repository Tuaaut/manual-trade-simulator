import { useEffect, useState } from 'react'
import './App.css'
import { CandlestickChart } from './components/CandlestickChart'

const BASE_VISIBLE_CANDLES = 36
const TIMEFRAME_OPTIONS = ['d1', 'h4', 'h1']
const FUTURE_REVEAL_LIMITS = {
  h1: 60,
  h4: 40,
  d1: 20,
}
const MINIMUM_HISTORY_BUFFER = 24
const DEFAULT_TRADE_SETTINGS = {
  h1: { slDistance: '18', tpDistance: '36' },
  h4: { slDistance: '38', tpDistance: '76' },
  d1: { slDistance: '500', tpDistance: '2000' },
}
const GOLD_CONTRACT_SIZE = 100
const STARTING_BALANCE = 100000
const MAX_JOURNAL_ITEMS = 12
const DEFAULT_INDICATORS = {
  smaEnabled: true,
  smaType: 'simple',
  smaPeriod: '25',
  rsiEnabled: false,
  rsiPeriod: '14',
  rsiUpper: '70',
  rsiLower: '30',
}

function createEmptyMarketData() {
  return {
    metadata: {
      source: '',
      instrument: '',
      rawFileName: '',
      rawFileNames: [],
      rawFileCount: 0,
      timeframe: '',
      candleCount: 0,
      rangeStart: '',
      rangeEnd: '',
      rangeStartDate: '',
      rangeEndDate: '',
    },
    candles: [],
  }
}

function formatPrice(value) {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

function formatSignedCurrency(value) {
  if (value > 0) {
    return `+${formatCurrency(value)}`
  }

  return formatCurrency(value)
}

function formatInstrumentLabel(value) {
  if (!value) {
    return ''
  }

  const [symbol, descriptor] = value.split('/')
  if (!descriptor) {
    return value.toUpperCase()
  }

  return `${symbol.trim().toUpperCase()} / ${descriptor.trim()}`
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

function formatDateInputValue(timestampSeconds) {
  if (!timestampSeconds) {
    return ''
  }

  return new Date(timestampSeconds * 1000).toISOString().slice(0, 10)
}

function formatPercent(value) {
  return `${value.toFixed(1)}%`
}

function getLatestSetupIndex(candles, futureRevealLimit) {
  return Math.max(0, candles.length - futureRevealLimit - 1)
}

function getPreferredSetupDateInput(candles, futureRevealLimit) {
  if (candles.length === 0) {
    return ''
  }

  return formatDateInputValue(candles[getLatestSetupIndex(candles, futureRevealLimit)].time)
}

function getResolvedDefaultSetupTimestamp(candles, timeframe, futureRevealLimit) {
  return parseInputValue(
    getPreferredSetupDateInput(candles, futureRevealLimit),
    timeframe,
  )
}

function parseInputValue(value, timeframe) {
  if (!value) {
    return null
  }

  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) {
    return null
  }

  if (timeframe === 'd1') {
    return Date.UTC(year, month - 1, day, 0, 0, 0) / 1000
  }

  // Use local midday so the chosen calendar date stays stable in the UI
  // while still mapping to a nearby intraday candle.
  return new Date(year, month - 1, day, 12, 0, 0).getTime() / 1000
}

function getMinimumHistoryCount(indicatorSettings) {
  if (indicatorSettings.smaEnabled) {
    const period = Number(indicatorSettings.smaPeriod) || 25
    return Math.max(BASE_VISIBLE_CANDLES, period * 2, 80)
  }

  if (indicatorSettings.rsiEnabled) {
    return Math.max(BASE_VISIBLE_CANDLES, 80)
  }

  return BASE_VISIBLE_CANDLES
}

function getVisibleHistoryCount(indicatorSettings, candleCount, futureRevealLimit) {
  const minimumHistoryCount = getMinimumHistoryCount(indicatorSettings)
  const maxVisibleCount = Math.max(
    minimumHistoryCount,
    candleCount - futureRevealLimit - 1,
  )

  if (indicatorSettings.smaEnabled) {
    return maxVisibleCount
  }

  if (indicatorSettings.rsiEnabled) {
    return Math.min(maxVisibleCount, Math.max(minimumHistoryCount, 80))
  }

  return Math.min(maxVisibleCount, BASE_VISIBLE_CANDLES)
}

function findScenarioStart(candles, futureRevealLimit, visibleHistoryCount) {
  const minimumCandlesRequired =
    visibleHistoryCount + futureRevealLimit + MINIMUM_HISTORY_BUFFER

  if (candles.length < minimumCandlesRequired) {
    return 0
  }

  const minStart = MINIMUM_HISTORY_BUFFER
  const maxStart = candles.length - visibleHistoryCount - futureRevealLimit
  const candidates = []

  for (let start = minStart; start <= maxStart; start += 1) {
    const setupSlice = candles.slice(start, start + visibleHistoryCount)
    const futureSlice = candles.slice(
      start + visibleHistoryCount,
      start + visibleHistoryCount + 8,
    )
    const setupVolatility = setupSlice.reduce(
      (score, candle) => score + Math.abs(candle.close - candle.open),
      0,
    )
    const futureVolatility = futureSlice.reduce(
      (score, candle) => score + Math.abs(candle.close - candle.open),
      0,
    )

    if (setupVolatility > 18 && futureVolatility > 4) {
      candidates.push(start)
    }
  }

  if (candidates.length === 0) {
    return minStart
  }

  return candidates[Math.floor(Math.random() * candidates.length)]
}

function createRoundState(candles, futureRevealLimit, visibleHistoryCount) {
  return {
    scenarioStart: findScenarioStart(candles, futureRevealLimit, visibleHistoryCount),
    visibleCount: visibleHistoryCount,
    trade: null,
  }
}

function createRoundStateFromSetupTime(
  candles,
  futureRevealLimit,
  targetTime,
  visibleHistoryCount,
) {
  const minimumSetupIndex = 0
  const maximumSetupIndex = candles.length - futureRevealLimit - 1
  if (maximumSetupIndex <= minimumSetupIndex) {
    return createRoundState(candles, futureRevealLimit, visibleHistoryCount)
  }

  let bestIndex = minimumSetupIndex
  let bestDistance = Number.POSITIVE_INFINITY

  for (let index = minimumSetupIndex; index <= maximumSetupIndex; index += 1) {
    const distance = Math.abs(candles[index].time - targetTime)
    if (distance < bestDistance) {
      bestDistance = distance
      bestIndex = index
    }
  }

  const scenarioStart = Math.max(0, bestIndex - visibleHistoryCount + 1)
  const resolvedVisibleCount = bestIndex - scenarioStart + 1

  return {
    scenarioStart,
    visibleCount: resolvedVisibleCount,
    trade: null,
  }
}

function getTradeExitOnCandle(trade, candle) {
  if (!trade || !candle) {
    return null
  }

  if (trade.direction === 'buy') {
    if (candle.low <= trade.stopLoss) {
      return {
        reason: 'stopLoss',
        price: trade.stopLoss,
        label: 'Hit stop loss',
        tone: 'danger',
      }
    }

    if (candle.high >= trade.takeProfit) {
      return {
        reason: 'takeProfit',
        price: trade.takeProfit,
        label: 'Hit take profit',
        tone: 'success',
      }
    }

    return null
  }

  if (candle.high >= trade.stopLoss) {
    return {
      reason: 'stopLoss',
      price: trade.stopLoss,
      label: 'Hit stop loss',
      tone: 'danger',
    }
  }

  if (candle.low <= trade.takeProfit) {
    return {
      reason: 'takeProfit',
      price: trade.takeProfit,
      label: 'Hit take profit',
      tone: 'success',
    }
  }

  return null
}

function calculatePnL(direction, entryPrice, exitPrice, lotSize) {
  const priceDifference =
    direction === 'buy' ? exitPrice - entryPrice : entryPrice - exitPrice
  return priceDifference * lotSize * GOLD_CONTRACT_SIZE
}

function getTradeOverlay(trade, setupCandle, latestVisibleCandle) {
  if (!trade || !setupCandle || !latestVisibleCandle) {
    return null
  }

  return {
    direction: trade.direction,
    status: trade.status,
    entry: {
      time: trade.setupTime,
      price: trade.entryPrice,
    },
    exit:
      trade.status === 'closed'
        ? {
            time: trade.exitTime,
            price: trade.exitPrice,
          }
        : {
            time: latestVisibleCandle.time,
            price: latestVisibleCandle.close,
          },
    stopLoss: trade.stopLoss,
    takeProfit: trade.takeProfit,
    resultLabel:
      trade.status === 'closed' ? trade.exitLabel : `Trade ${trade.status}`,
    resultToneColor:
      trade.status === 'closed'
        ? '#f3c969'
        : '#e5d2a8',
  }
}

function summarizeTradeResult(trade) {
  if (!trade || trade.status !== 'closed') {
    return 'Open'
  }

  return trade.profitLoss >= 0 ? 'Win' : 'Loss'
}

function createJournalEntry({
  type,
  timeframe,
  setupCandle,
  exitCandle = null,
  trade = null,
}) {
  const uniqueId =
    globalThis.crypto?.randomUUID?.() ??
    `${setupCandle.time}-${Date.now()}-${Math.random().toString(16).slice(2)}`

  if (type === 'skip') {
    return {
      id: uniqueId,
      type: 'skip',
      timeframe,
      setupTime: setupCandle.time,
      setupLabel: setupCandle.timeLabel,
      direction: 'skip',
      resultLabel: 'Skipped setup',
      profitLoss: 0,
      detail: 'Moved on without opening a trade.',
    }
  }

  const outcome = summarizeTradeResult(trade)
  return {
    id: uniqueId,
    type: 'trade',
    timeframe,
    setupTime: trade.setupTime,
    setupLabel: setupCandle.timeLabel,
    exitTime: trade.exitTime,
    exitLabel: exitCandle ? formatTimeLabel(exitCandle.time * 1000, timeframe) : '',
    direction: trade.direction,
    resultLabel: outcome,
    profitLoss: trade.profitLoss ?? 0,
    detail: `${trade.direction.toUpperCase()} ${formatPrice(trade.entryPrice)} -> ${formatPrice(
      trade.exitPrice,
    )}`,
  }
}

function appendJournalEntry(currentEntries, entry) {
  return [entry, ...currentEntries].slice(0, MAX_JOURNAL_ITEMS)
}

function computeSma(candles, period) {
  if (!period || period < 1) {
    return []
  }

  const result = []
  let rollingSum = 0

  candles.forEach((candle, index) => {
    rollingSum += candle.close
    if (index >= period) {
      rollingSum -= candles[index - period].close
    }
    if (index >= period - 1) {
      result.push({
        time: candle.time,
        value: Number((rollingSum / period).toFixed(4)),
      })
    }
  })

  return result
}

function computeRsi(candles, period) {
  if (!period || period < 2 || candles.length <= period) {
    return []
  }

  let gainSum = 0
  let lossSum = 0
  const result = []

  for (let index = 1; index <= period; index += 1) {
    const change = candles[index].close - candles[index - 1].close
    gainSum += change > 0 ? change : 0
    lossSum += change < 0 ? Math.abs(change) : 0
  }

  let averageGain = gainSum / period
  let averageLoss = lossSum / period

  for (let index = period; index < candles.length; index += 1) {
    if (index > period) {
      const change = candles[index].close - candles[index - 1].close
      const gain = change > 0 ? change : 0
      const loss = change < 0 ? Math.abs(change) : 0
      averageGain = (averageGain * (period - 1) + gain) / period
      averageLoss = (averageLoss * (period - 1) + loss) / period
    }

    const relativeStrength =
      averageLoss === 0 ? 100 : averageGain / averageLoss
    const rsi =
      averageLoss === 0
        ? 100
        : 100 - 100 / (1 + relativeStrength)

    result.push({
      time: candles[index].time,
      value: Number(rsi.toFixed(2)),
    })
  }

  return result
}

function App() {
  const [timeframe, setTimeframe] = useState('d1')
  const [tradeSettings, setTradeSettings] = useState(DEFAULT_TRADE_SETTINGS)
  const [manifest, setManifest] = useState(null)
  const [marketDataByTimeframe, setMarketDataByTimeframe] = useState({
    h1: createEmptyMarketData(),
    h4: createEmptyMarketData(),
    d1: createEmptyMarketData(),
  })
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [round, setRound] = useState({
    scenarioStart: 0,
    visibleCount: BASE_VISIBLE_CANDLES,
    trade: null,
  })
  const [account, setAccount] = useState({
    balance: STARTING_BALANCE,
    closedTrades: 0,
  })
  const [sessionJournal, setSessionJournal] = useState([])
  const [skipCount, setSkipCount] = useState(0)
  const [lotSize, setLotSize] = useState('1')
  const [indicatorSettings, setIndicatorSettings] = useState(DEFAULT_INDICATORS)
  const [setupDateInput, setSetupDateInput] = useState('')
  const [jumpToLatestSignal, setJumpToLatestSignal] = useState(0)

  const futureRevealLimit = FUTURE_REVEAL_LIMITS[timeframe]
  const activeMarketData = marketDataByTimeframe[timeframe]
  const activeCandles = activeMarketData.candles
  const visibleHistoryCount = getVisibleHistoryCount(
    indicatorSettings,
    activeCandles.length,
    futureRevealLimit,
  )
  const minimumCandlesRequired = visibleHistoryCount + futureRevealLimit + 1
  const hasEnoughCandles = activeCandles.length >= minimumCandlesRequired

  useEffect(() => {
    let isCancelled = false

    async function loadManifest() {
      setIsLoading(true)
      setLoadError('')

      try {
        const response = await fetch('/market-data/manifest.json')
        if (!response.ok) {
          throw new Error(`Manifest request failed: ${response.status}`)
        }

        const nextManifest = await response.json()
        if (!isCancelled) {
          setManifest(nextManifest)
        }
      } catch (error) {
        if (!isCancelled) {
          setLoadError(error instanceof Error ? error.message : 'Unknown error')
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false)
        }
      }
    }

    loadManifest()

    return () => {
      isCancelled = true
    }
  }, [])

  useEffect(() => {
    if (!manifest?.timeframes?.[timeframe]) {
      return
    }

    if (marketDataByTimeframe[timeframe].candles.length > 0) {
      return
    }

    let isCancelled = false

    async function loadTimeframeData() {
      setIsLoading(true)
      setLoadError('')

      try {
        const response = await fetch(manifest.timeframes[timeframe].file)
        if (!response.ok) {
          throw new Error(`Timeframe request failed: ${response.status}`)
        }

        const payload = await response.json()
        if (!isCancelled) {
          setMarketDataByTimeframe((current) => ({
            ...current,
            [timeframe]: payload,
          }))
          const nextRound = createRoundStateFromSetupTime(
            payload.candles,
            FUTURE_REVEAL_LIMITS[timeframe],
            getResolvedDefaultSetupTimestamp(
              payload.candles,
              timeframe,
              FUTURE_REVEAL_LIMITS[timeframe],
            ),
            getVisibleHistoryCount(
              indicatorSettings,
              payload.candles.length,
              FUTURE_REVEAL_LIMITS[timeframe],
            ),
          )
          setRound(nextRound)
          setSetupDateInput(
            getPreferredSetupDateInput(payload.candles, FUTURE_REVEAL_LIMITS[timeframe]),
          )
        }
      } catch (error) {
        if (!isCancelled) {
          setLoadError(error instanceof Error ? error.message : 'Unknown error')
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false)
        }
      }
    }

    loadTimeframeData()

    return () => {
      isCancelled = true
    }
  }, [manifest, timeframe, marketDataByTimeframe, indicatorSettings])

  const scenarioCandles = activeCandles.slice(
    round.scenarioStart,
    round.scenarioStart + round.visibleCount + futureRevealLimit,
  )
  const visibleCandles = scenarioCandles.slice(0, round.visibleCount)
  const activeTrade = round.trade
  const setupCandle = activeTrade?.status === 'open'
    ? activeCandles.find((candle) => candle.time === round.trade.setupTime) ?? null
    : visibleCandles.at(-1)
  const latestVisibleCandle = visibleCandles.at(-1)
  const nextHiddenCandle = scenarioCandles[round.visibleCount]
  const currentTradeSettings = tradeSettings[timeframe]
  const tradeOverlay = getTradeOverlay(
    activeTrade,
    setupCandle,
    latestVisibleCandle,
  )
  const canOpenTrade =
    activeTrade?.status !== 'open' &&
    setupCandle !== null &&
    nextHiddenCandle !== undefined
  const canAdvanceTrade =
    activeTrade?.status === 'open' && nextHiddenCandle !== undefined

  const parsedLotSize = Number(lotSize) || 0
  const unrealizedPnL =
    activeTrade?.status === 'open'
      ? calculatePnL(
          activeTrade.direction,
          activeTrade.entryPrice,
          latestVisibleCandle.close,
          activeTrade.lotSize,
        )
      : 0
  const accountEquity = account.balance + unrealizedPnL
  const isAccountBlown = account.balance <= 0
  const tradeJournal = sessionJournal.filter((entry) => entry.type === 'trade')
  const winCount = tradeJournal.filter((entry) => entry.profitLoss > 0).length
  const lossCount = tradeJournal.filter((entry) => entry.profitLoss < 0).length
  const realizedPnL = tradeJournal.reduce((total, entry) => total + entry.profitLoss, 0)
  const totalDecisions = tradeJournal.length + skipCount
  const winRate = tradeJournal.length > 0 ? (winCount / tradeJournal.length) * 100 : 0

  const smaPeriod = Number(indicatorSettings.smaPeriod)
  const rsiPeriod = Number(indicatorSettings.rsiPeriod)
  const rsiUpper = Number(indicatorSettings.rsiUpper)
  const rsiLower = Number(indicatorSettings.rsiLower)
  const indicatorPayload = {
    sma:
      indicatorSettings.smaEnabled && smaPeriod > 0
        ? {
            data: computeSma(visibleCandles, smaPeriod),
            period: smaPeriod,
          }
        : null,
    rsi:
      indicatorSettings.rsiEnabled && rsiPeriod > 1
        ? {
            data: computeRsi(visibleCandles, rsiPeriod),
            period: rsiPeriod,
            upper: rsiUpper,
            lower: rsiLower,
          }
        : null,
  }
  const minimumSetupDate = activeMarketData.metadata.rangeStartDate
  const maximumSetupDate = activeCandles.length
    ? formatDateInputValue(
        activeCandles[getLatestSetupIndex(activeCandles, futureRevealLimit)]?.time,
      )
    : activeMarketData.metadata.rangeEndDate
  function updateTradeSetting(key, value) {
    setTradeSettings((currentSettings) => ({
      ...currentSettings,
      [timeframe]: {
        ...currentSettings[timeframe],
        [key]: value,
      },
    }))
  }

  function updateIndicatorSetting(key, value) {
    setIndicatorSettings((current) => {
      const nextSettings = {
        ...current,
        [key]: value,
      }

      if (activeCandles.length > 0 && !round.trade) {
        const nextVisibleHistoryCountResolved = getVisibleHistoryCount(
          nextSettings,
          activeCandles.length,
          futureRevealLimit,
        )
        const currentSetupCandle =
          activeCandles[round.scenarioStart + round.visibleCount - 1] ?? null
        const targetTime =
          currentSetupCandle?.time ??
          getResolvedDefaultSetupTimestamp(activeCandles, timeframe, futureRevealLimit)
        const nextRound = createRoundStateFromSetupTime(
          activeCandles,
          futureRevealLimit,
          targetTime,
          nextVisibleHistoryCountResolved,
        )

        setRound(nextRound)
        setSetupDateInput(
          (currentInput) =>
            currentInput || getPreferredSetupDateInput(activeCandles, futureRevealLimit),
        )
      }

      return nextSettings
    })
  }

  function handleTimeframeChange(nextTimeframe) {
    setTimeframe(nextTimeframe)
    const nextCandles = marketDataByTimeframe[nextTimeframe].candles
    const nextVisibleHistoryCount = getVisibleHistoryCount(
      indicatorSettings,
      nextCandles.length,
      FUTURE_REVEAL_LIMITS[nextTimeframe],
    )
    if (nextCandles.length > 0) {
      const nextRound = createRoundStateFromSetupTime(
        nextCandles,
        FUTURE_REVEAL_LIMITS[nextTimeframe],
        getResolvedDefaultSetupTimestamp(
          nextCandles,
          nextTimeframe,
          FUTURE_REVEAL_LIMITS[nextTimeframe],
        ),
        nextVisibleHistoryCount,
      )
      setRound(nextRound)
      setSetupDateInput(
        getPreferredSetupDateInput(
          nextCandles,
          FUTURE_REVEAL_LIMITS[nextTimeframe],
        ),
      )
    } else {
      setRound({
        scenarioStart: 0,
        visibleCount: nextVisibleHistoryCount,
        trade: null,
      })
      setSetupDateInput('')
    }
  }

  function handleSetupDateChange(nextValue) {
    setSetupDateInput(nextValue)
    const targetTime = parseInputValue(nextValue, timeframe)
    if (!targetTime || activeCandles.length === 0) {
      return
    }

    const nextRound = createRoundStateFromSetupTime(
      activeCandles,
      futureRevealLimit,
      targetTime,
      visibleHistoryCount,
    )
    setRound(nextRound)
  }

  function openTrade(direction) {
    if (!canOpenTrade || parsedLotSize <= 0 || isAccountBlown) {
      return
    }

    const slDistance = Number(currentTradeSettings.slDistance)
    const tpDistance = Number(currentTradeSettings.tpDistance)

    if (!slDistance || !tpDistance) {
      return
    }

    const entryPrice = setupCandle.close
    const stopLoss =
      direction === 'buy' ? entryPrice - slDistance : entryPrice + slDistance
    const takeProfit =
      direction === 'buy' ? entryPrice + tpDistance : entryPrice - tpDistance
    const revealedCandle = nextHiddenCandle
    const exit = getTradeExitOnCandle(
      {
        direction,
        entryPrice,
        stopLoss,
        takeProfit,
      },
      revealedCandle,
    )

    let profitLoss = 0
    if (exit) {
      profitLoss = calculatePnL(direction, entryPrice, exit.price, parsedLotSize)
      setAccount((current) => ({
        balance: current.balance + profitLoss,
        closedTrades: current.closedTrades + 1,
      }))
      const closedTrade = {
        direction,
        setupTime: setupCandle.time,
        lotSize: parsedLotSize,
        entryPrice,
        stopLoss,
        takeProfit,
        status: 'closed',
        exitPrice: exit.price,
        exitTime: revealedCandle.time,
        exitLabel: exit.label,
        exitTone: exit.tone,
        exitReason: exit.reason,
        profitLoss,
      }
      setSessionJournal((current) =>
        appendJournalEntry(
          current,
          createJournalEntry({
            type: 'trade',
            timeframe,
            setupCandle,
            exitCandle: revealedCandle,
            trade: closedTrade,
          }),
        ),
      )
    }

    setRound((currentRound) => ({
      ...currentRound,
      visibleCount: currentRound.visibleCount + 1,
      trade: {
        direction,
        setupTime: setupCandle.time,
        lotSize: parsedLotSize,
        entryPrice,
        stopLoss,
        takeProfit,
        status: exit ? 'closed' : 'open',
        exitPrice: exit?.price ?? null,
        exitTime: exit ? revealedCandle.time : null,
        exitLabel: exit?.label ?? null,
        exitTone: exit?.tone ?? null,
        exitReason: exit?.reason ?? null,
        profitLoss,
      },
    }))
  }

  function handleNextCandle() {
    if (!canAdvanceTrade) {
      return
    }

    const revealedCandle = nextHiddenCandle
    const exit = getTradeExitOnCandle(activeTrade, revealedCandle)

    if (exit) {
      const profitLoss = calculatePnL(
        activeTrade.direction,
        activeTrade.entryPrice,
        exit.price,
        activeTrade.lotSize,
      )
      setAccount((current) => ({
        balance: current.balance + profitLoss,
        closedTrades: current.closedTrades + 1,
      }))
      const closedTrade = {
        ...activeTrade,
        status: 'closed',
        exitPrice: exit.price,
        exitTime: revealedCandle.time,
        exitLabel: exit.label,
        exitTone: exit.tone,
        exitReason: exit.reason,
        profitLoss,
      }
      setSessionJournal((current) =>
        appendJournalEntry(
          current,
          createJournalEntry({
            type: 'trade',
            timeframe,
            setupCandle,
            exitCandle: revealedCandle,
            trade: closedTrade,
          }),
        ),
      )

      setRound((currentRound) => ({
        ...currentRound,
        visibleCount: currentRound.visibleCount + 1,
        trade: {
          ...currentRound.trade,
          status: 'closed',
          exitPrice: exit.price,
          exitTime: revealedCandle.time,
          exitLabel: exit.label,
          exitTone: exit.tone,
          exitReason: exit.reason,
          profitLoss,
        },
      }))
      return
    }

    setRound((currentRound) => ({
      ...currentRound,
      visibleCount: currentRound.visibleCount + 1,
    }))
  }

  function handleSkipSetup() {
    if (activeTrade?.status === 'open' || !nextHiddenCandle || isAccountBlown) {
      return
    }

    setSkipCount((current) => current + 1)
    setSessionJournal((current) =>
      appendJournalEntry(
        current,
        createJournalEntry({
          type: 'skip',
          timeframe,
          setupCandle,
        }),
      ),
    )
    setRound((currentRound) => ({
      ...currentRound,
      visibleCount: currentRound.visibleCount + 1,
      trade: null,
    }))
  }

  function handleResetRound() {
    const nextRound = createRoundStateFromSetupTime(
      activeCandles,
      futureRevealLimit,
      getResolvedDefaultSetupTimestamp(activeCandles, timeframe, futureRevealLimit),
      visibleHistoryCount,
    )
    setRound(nextRound)
    setSetupDateInput(getPreferredSetupDateInput(activeCandles, futureRevealLimit))
    if (isAccountBlown) {
      setAccount({
        balance: STARTING_BALANCE,
        closedTrades: 0,
      })
      setSessionJournal([])
      setSkipCount(0)
    }
  }

  function handleJumpToLatestSetup() {
    if (activeCandles.length === 0) {
      return
    }

    const latestSetupDateInput = getPreferredSetupDateInput(
      activeCandles,
      futureRevealLimit,
    )
    const latestSetupTimestamp = getResolvedDefaultSetupTimestamp(
      activeCandles,
      timeframe,
      futureRevealLimit,
    )

    if (!latestSetupTimestamp) {
      return
    }

    const nextRound = createRoundStateFromSetupTime(
      activeCandles,
      futureRevealLimit,
      latestSetupTimestamp,
      visibleHistoryCount,
    )

    setRound(nextRound)
    setSetupDateInput(latestSetupDateInput)
    setJumpToLatestSignal((current) => current + 1)
  }

  if (isLoading && activeCandles.length === 0) {
    return (
      <main className="app-shell">
        <section className="chart-panel">
          <div>
            <p className="eyebrow">Manual Trade Simulator</p>
            <h1 className="compact-title">Loading market data...</h1>
            <p className="mini-text">
              The app is loading the selected timeframe from runtime market data files.
            </p>
          </div>
        </section>
      </main>
    )
  }

  if (loadError) {
    return (
      <main className="app-shell">
        <section className="chart-panel">
          <div>
            <p className="eyebrow">Manual Trade Simulator</p>
            <h1 className="compact-title">Market data could not be loaded.</h1>
            <p className="mini-text">
              Error: <code>{loadError}</code>
            </p>
            <p className="mini-text">
              Run <code>npm run sync:data</code> to regenerate runtime data from
              <code> ../data/raw</code>.
            </p>
          </div>
        </section>
      </main>
    )
  }

  if (!hasEnoughCandles) {
    return (
      <main className="app-shell">
        <section className="chart-panel">
          <div>
            <p className="eyebrow">Manual Trade Simulator</p>
            <h1 className="compact-title">More real candle data is needed.</h1>
            <p className="mini-text">
              The selected timeframe does not have enough candles for a replay round
              yet. Sync more raw CSV data or use another timeframe.
            </p>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="app-shell">
      <section className="summary-bar">
        <div className="brand-block">
          <span className="brand-kicker">Manual Replay Desk</span>
          <strong className="brand-title">Manual Trade Simulator</strong>
          <span className="brand-subtitle">
            Drill into historical gold setups, reveal candles, and manage the trade.
          </span>
        </div>
        <div className="summary-actions">
          <div className="instrument-chip">
            <span className="instrument-dot" aria-hidden="true" />
            <span>{formatInstrumentLabel(activeMarketData.metadata.instrument)}</span>
          </div>
          <div className="timeframe-switcher">
            {TIMEFRAME_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                className={`timeframe-button ${timeframe === option ? 'active' : ''}`}
                onClick={() => handleTimeframeChange(option)}
              >
                {option.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="balance-pill">
            <span className="balance-label">Balance</span>
            <strong>{formatCurrency(account.balance)}</strong>
          </div>
        </div>
      </section>

      <section className="chart-panel main-chart-panel">
        <div className="panel-heading">
          <div>
            <p className="panel-kicker">Trade simulator</p>
            <h1 className="compact-title">
              Pick a direction, set SL and TP, then reveal candles until the trade exits.
            </h1>
          </div>
        </div>

        <div className="chart-toolbar">
          <div className="chart-context">
            <span className="status-label">Simulator View</span>
            <strong>
              {activeMarketData.metadata.rangeStartDate} to {activeMarketData.metadata.rangeEndDate}
            </strong>
            <span>Explore the full history, then jump back to the latest setup instantly.</span>
          </div>

          <details className="indicator-dropdown chart-indicator-dropdown">
            <summary>
              <span className="indicator-summary-icon" aria-hidden="true">
                <span className="indicator-summary-bars" />
              </span>
              <span>Indicators</span>
            </summary>
            <div className="indicator-grid">
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={indicatorSettings.smaEnabled}
                  onChange={(event) =>
                    updateIndicatorSetting('smaEnabled', event.target.checked)
                  }
                />
                <span>Moving Average</span>
              </label>
              {indicatorSettings.smaEnabled ? (
                <>
                  <label className="field-block">
                    <span>MA type</span>
                    <select
                      value={indicatorSettings.smaType}
                      onChange={(event) =>
                        updateIndicatorSetting('smaType', event.target.value)
                      }
                    >
                      <option value="simple">Simple</option>
                    </select>
                  </label>
                  <label className="field-block">
                    <span>MA period</span>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={indicatorSettings.smaPeriod}
                      onChange={(event) =>
                        updateIndicatorSetting('smaPeriod', event.target.value)
                      }
                    />
                  </label>
                </>
              ) : null}

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={indicatorSettings.rsiEnabled}
                  onChange={(event) =>
                    updateIndicatorSetting('rsiEnabled', event.target.checked)
                  }
                />
                <span>RSI</span>
              </label>
              {indicatorSettings.rsiEnabled ? (
                <>
                  <label className="field-block">
                    <span>RSI period</span>
                    <input
                      type="number"
                      min="2"
                      step="1"
                      value={indicatorSettings.rsiPeriod}
                      onChange={(event) =>
                        updateIndicatorSetting('rsiPeriod', event.target.value)
                      }
                    />
                  </label>
                  <label className="field-block">
                    <span>RSI upper</span>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      step="1"
                      value={indicatorSettings.rsiUpper}
                      onChange={(event) =>
                        updateIndicatorSetting('rsiUpper', event.target.value)
                      }
                    />
                  </label>
                  <label className="field-block">
                    <span>RSI lower</span>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      step="1"
                      value={indicatorSettings.rsiLower}
                      onChange={(event) =>
                        updateIndicatorSetting('rsiLower', event.target.value)
                      }
                    />
                  </label>
                </>
              ) : null}
            </div>
          </details>
        </div>

        <CandlestickChart
          candles={visibleCandles}
          tradeOverlay={tradeOverlay}
          indicators={indicatorPayload}
          onJumpToLatest={handleJumpToLatestSetup}
          jumpToLatestSignal={jumpToLatestSignal}
          predictionBoundaryTime={
            activeTrade?.status === 'open'
              ? activeTrade.setupTime
              : setupCandle.time
          }
        />

        <div className="chart-caption">
          <span>
            Setup candle: <strong>{setupCandle.timeLabel}</strong>
          </span>
          <span>
            {activeTrade ? (
              <>
                Last revealed: <strong>{latestVisibleCandle.timeLabel}</strong>
              </>
            ) : (
              <>
                Next candle: <strong>hidden</strong>
              </>
            )}
          </span>
        </div>

        <div className="trade-status-strip">
          {!activeTrade ? (
            <>
              <span className={`status-pill ${isAccountBlown ? 'danger' : 'neutral'}`}>
                {isAccountBlown ? 'Account empty' : 'Waiting'}
              </span>
              <span>
                {isAccountBlown
                  ? 'Open a new session to start again.'
                  : 'Choose Buy or Sell to reveal the next candle and open the trade.'}
              </span>
            </>
          ) : activeTrade.status === 'closed' ? (
            <>
              <span
                className={`status-pill ${
                  activeTrade.exitTone === 'success' ? 'success' : 'danger'
                }`}
              >
                {activeTrade.exitLabel}
              </span>
              <span>
                {activeTrade.direction.toUpperCase()} from{' '}
                <strong>{formatPrice(activeTrade.entryPrice)}</strong> to{' '}
                <strong>{formatPrice(activeTrade.exitPrice)}</strong>
              </span>
              <span>
                P/L: <strong>{formatCurrency(activeTrade.profitLoss)}</strong>
              </span>
              <span>
                {isAccountBlown ? (
                  <>Start a new session to continue.</>
                ) : (
                  <>Ready for the next trade from <strong>{setupCandle.timeLabel}</strong>.</>
                )}
              </span>
            </>
          ) : (
            <>
              <span className="status-pill active">
                {activeTrade.direction.toUpperCase()} open
              </span>
              <span>
                Entry <strong>{formatPrice(activeTrade.entryPrice)}</strong>
              </span>
              <span>
                SL <strong>{formatPrice(activeTrade.stopLoss)}</strong>
              </span>
              <span>
                TP <strong>{formatPrice(activeTrade.takeProfit)}</strong>
              </span>
              <span>
                Unrealized <strong>{formatCurrency(unrealizedPnL)}</strong>
              </span>
            </>
          )}
        </div>
      </section>

      <section className="workspace-panel professional-layout">
        <aside className="control-panel">
          <div className="panel-heading">
            <div>
              <p className="panel-kicker">Trade setup</p>
              <h2>Open one trade.</h2>
            </div>
          </div>

          <div className="trade-input-grid">
            <label className="field-block">
              <span>Setup date</span>
              <input
                type="date"
                value={setupDateInput}
                min={minimumSetupDate}
                max={maximumSetupDate}
                onChange={(event) => handleSetupDateChange(event.target.value)}
              />
            </label>
            <label className="field-block">
              <span>Lot size</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={lotSize}
                onChange={(event) => setLotSize(event.target.value)}
              />
            </label>
            <label className="field-block">
              <span>SL (Pips)</span>
              <input
                type="number"
                min="1"
                step="1"
                value={currentTradeSettings.slDistance}
                onChange={(event) =>
                  updateTradeSetting('slDistance', event.target.value)
                }
              />
            </label>
            <label className="field-block">
              <span>TP (Pips)</span>
              <input
                type="number"
                min="1"
                step="1"
                value={currentTradeSettings.tpDistance}
                onChange={(event) =>
                  updateTradeSetting('tpDistance', event.target.value)
                }
              />
            </label>
          </div>

          <div className="prediction-buttons" role="group" aria-label="Direction">
            {['buy', 'sell'].map((option) => (
              <button
                key={option}
                type="button"
                className={`prediction-button ${option} ${
                  activeTrade?.status === 'open' && activeTrade.direction === option
                    ? 'selected'
                    : ''
                }`}
                onClick={() => openTrade(option)}
                disabled={!canOpenTrade || isAccountBlown}
              >
                {option}
              </button>
            ))}
            <button
              type="button"
              className="prediction-button skip"
              onClick={handleSkipSetup}
              disabled={activeTrade?.status === 'open' || !nextHiddenCandle || isAccountBlown}
            >
              skip
            </button>
          </div>

          <div className="action-buttons">
            <button
              type="button"
              className={`secondary-action ${isAccountBlown ? 'attention-action' : ''}`}
              onClick={handleResetRound}
            >
              {isAccountBlown ? 'Start New Session' : 'New Setup'}
            </button>
            <button
              type="button"
              className="primary-action"
              onClick={handleNextCandle}
              disabled={!canAdvanceTrade}
            >
              Next Candle
            </button>
          </div>
        </aside>

          <div className="info-stack">
          <div className="result-card">
            <span className="status-label">Account</span>
            <strong>{formatCurrency(account.balance)}</strong>
            <p>Starting balance: {formatCurrency(STARTING_BALANCE)}</p>
            <p>Closed trades: {account.closedTrades}</p>
            <p>Session skips: {skipCount}</p>
            <p>
              Open equity:{' '}
              <strong>{formatCurrency(accountEquity)}</strong>
            </p>

            <span className="status-label section-spacer">Trade status</span>
            {!activeTrade ? (
              <>
                <strong>{isAccountBlown ? 'Account balance is zero' : 'Waiting for entry'}</strong>
                <p>
                  {isAccountBlown
                    ? 'Trading is disabled until you start a new session.'
                    : 'Buy or sell reveals the next candle immediately and opens one active trade from the setup close.'}
                </p>
              </>
            ) : activeTrade.status === 'closed' ? (
              <>
                <strong className={`result-${activeTrade.exitTone}`}>
                  {activeTrade.exitLabel}
                </strong>
                <p>
                  Exit: <strong>{formatPrice(activeTrade.exitPrice)}</strong> on{' '}
                  <strong>{formatTimeLabel(activeTrade.exitTime * 1000, timeframe)}</strong>
                </p>
                <p>
                  Realized P/L:{' '}
                  <strong>{formatCurrency(activeTrade.profitLoss)}</strong>
                </p>
                <p>
                  The next revealed candle is now the new setup, so you can click
                  <strong> Buy</strong> or <strong>Sell</strong> again without resetting.
                </p>
              </>
            ) : (
              <>
                <strong
                  className="result-neutral"
                >
                  Trade is still open
                </strong>
                <p>
                  Entry: <strong>{formatPrice(activeTrade.entryPrice)}</strong>
                </p>
                <p>
                  Lot size: <strong>{activeTrade.lotSize}</strong>
                </p>
                <p>
                  Stop loss: <strong>{formatPrice(activeTrade.stopLoss)}</strong>
                </p>
                <p>
                  Take profit: <strong>{formatPrice(activeTrade.takeProfit)}</strong>
                </p>
                <p>
                  Unrealized P/L:{' '}
                  <strong>{formatCurrency(unrealizedPnL)}</strong>
                </p>
              </>
            )}
          </div>

          <div className="note-card">
            <span className="status-label">Session stats</span>
            <strong>{totalDecisions ? `${totalDecisions} decisions logged` : 'No decisions yet'}</strong>
            <div className="stats-grid">
              <div className="stat-chip">
                <span>Wins</span>
                <strong>{winCount}</strong>
              </div>
              <div className="stat-chip">
                <span>Losses</span>
                <strong>{lossCount}</strong>
              </div>
              <div className="stat-chip">
                <span>Win rate</span>
                <strong>{formatPercent(winRate)}</strong>
              </div>
              <div className="stat-chip">
                <span>Realized P/L</span>
                <strong className={realizedPnL >= 0 ? 'result-success' : 'result-danger'}>
                  {formatSignedCurrency(realizedPnL)}
                </strong>
              </div>
            </div>
          </div>

          <div className="note-card">
            <span className="status-label">Journal</span>
            {sessionJournal.length === 0 ? (
              <p>Buy, sell, or skip a setup to start building the session log.</p>
            ) : (
              <div className="journal-list">
                {sessionJournal.map((entry) => (
                  <article key={entry.id} className="journal-item">
                    <div className="journal-row">
                      <strong>{entry.resultLabel}</strong>
                      <span className="journal-time">{entry.setupLabel}</span>
                    </div>
                    <p>
                      {entry.direction.toUpperCase()} on {entry.timeframe.toUpperCase()}
                    </p>
                    <p>{entry.detail}</p>
                    {entry.type === 'trade' ? (
                      <p>
                        {entry.exitLabel ? `Exit ${entry.exitLabel}` : 'Awaiting exit'} ·{' '}
                        <strong
                          className={
                            entry.profitLoss >= 0 ? 'result-success' : 'result-danger'
                          }
                        >
                          {formatSignedCurrency(entry.profitLoss)}
                        </strong>
                      </p>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="note-card">
            <span className="status-label">Rules</span>
            <p>Default account balance is {formatCurrency(STARTING_BALANCE)}.</p>
            <p>Lot assumption: 1 lot = 100 oz of gold for P/L calculation.</p>
            <p>Buy exits if a future candle low touches SL or high touches TP.</p>
            <p>Sell exits if a future candle high touches SL or low touches TP.</p>
            <p>If one candle touches both, the simulator assumes stop loss first.</p>
          </div>
        </div>
      </section>
    </main>
  )
}

export default App
