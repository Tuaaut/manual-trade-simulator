import { useEffect, useRef, useState } from 'react'
import {
  CandlestickSeries,
  LineSeries,
  createChart,
  createSeriesMarkers,
} from 'lightweight-charts'

class ForecastBoundaryRenderer {
  constructor(stateRef) {
    this.stateRef = stateRef
  }

  draw(target) {
    const state = this.stateRef.current
    if (!state.chart || state.boundaryTime == null) {
      return
    }

    const x = state.chart.timeScale().timeToCoordinate(state.boundaryTime)
    if (x == null) {
      return
    }

    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const clampedX = Math.max(0, Math.min(x, mediaSize.width))

      context.save()
      context.strokeStyle = 'rgba(241, 177, 37, 0.75)'
      context.lineWidth = 1
      context.setLineDash([6, 6])
      context.beginPath()
      context.moveTo(clampedX, 0)
      context.lineTo(clampedX, mediaSize.height)
      context.stroke()

      context.setLineDash([])
      context.font = '12px sans-serif'
      context.fillStyle = 'rgba(223, 230, 242, 0.68)'
      context.fillText('Past history', 12, 18)

      if (clampedX + 12 < mediaSize.width) {
        context.textAlign = 'left'
        context.fillText('Forecast', clampedX + 12, 18)
      }

      context.restore()
    })
  }

  drawBackground(target) {
    const state = this.stateRef.current
    if (!state.chart || state.boundaryTime == null) {
      return
    }

    const x = state.chart.timeScale().timeToCoordinate(state.boundaryTime)
    if (x == null) {
      return
    }

    target.useMediaCoordinateSpace(({ context, mediaSize }) => {
      const clampedX = Math.max(0, Math.min(x, mediaSize.width))

      context.save()
      context.fillStyle = 'rgba(241, 177, 37, 0.04)'
      context.fillRect(clampedX, 0, mediaSize.width - clampedX, mediaSize.height)
      context.restore()
    })
  }
}

class ForecastBoundaryPrimitive {
  constructor() {
    this.stateRef = {
      current: {
        chart: null,
        boundaryTime: null,
      },
    }
    this.renderer = new ForecastBoundaryRenderer(this.stateRef)
    this.requestUpdate = null
  }

  attached(param) {
    this.stateRef.current.chart = param.chart
    this.requestUpdate = param.requestUpdate
  }

  detached() {
    this.stateRef.current.chart = null
    this.requestUpdate = null
  }

  paneViews() {
    return [
      {
        zOrder: () => 'top',
        renderer: () => this.renderer,
      },
    ]
  }

  setBoundaryTime(boundaryTime) {
    this.stateRef.current.boundaryTime = boundaryTime
    this.requestUpdate?.()
  }
}

export function CandlestickChart({
  candles,
  tradeOverlay = null,
  indicators = {
    sma: null,
    rsi: null,
  },
  onJumpToLatest,
  jumpToLatestSignal = 0,
  predictionBoundaryTime = null,
}) {
  const containerRef = useRef(null)
  const chartRef = useRef(null)
  const seriesRef = useRef(null)
  const pathSeriesRef = useRef(null)
  const markersRef = useRef(null)
  const priceLinesRef = useRef([])
  const smaSeriesRef = useRef(null)
  const rsiSeriesRef = useRef(null)
  const rsiPriceLinesRef = useRef([])
  const boundaryPrimitiveRef = useRef(null)
  const candlesRef = useRef(candles)
  const barSpacingRef = useRef(9)
  const [hoveredCandle, setHoveredCandle] = useState(null)

  useEffect(() => {
    candlesRef.current = candles
  }, [candles])

  useEffect(() => {
    if (!containerRef.current) {
      return undefined
    }

    const chart = createChart(containerRef.current, {
      autoSize: true,
      layout: {
        background: { color: '#101722' },
        textColor: '#d7deea',
      },
      grid: {
        vertLines: { color: 'rgba(189, 201, 219, 0.08)' },
        horzLines: { color: 'rgba(189, 201, 219, 0.08)' },
      },
      crosshair: {
        vertLine: {
          color: 'rgba(245, 199, 90, 0.35)',
          labelBackgroundColor: '#e8aa14',
        },
        horzLine: {
          color: 'rgba(245, 199, 90, 0.35)',
          labelBackgroundColor: '#e8aa14',
        },
      },
      rightPriceScale: {
        borderColor: 'rgba(189, 201, 219, 0.18)',
      },
      timeScale: {
        borderColor: 'rgba(189, 201, 219, 0.18)',
        rightOffset: 10,
        barSpacing: barSpacingRef.current,
      },
    })

    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#38b47b',
      downColor: '#e06262',
      borderVisible: false,
      wickUpColor: '#38b47b',
      wickDownColor: '#e06262',
      priceLineVisible: false,
    })
    const pathSeries = chart.addSeries(LineSeries, {
      color: '#f1b125',
      lineWidth: 2,
      crosshairMarkerVisible: false,
      lastValueVisible: false,
      priceLineVisible: false,
      pointMarkersVisible: false,
    })
    const markerPlugin = createSeriesMarkers(candlestickSeries, [])
    const handleCrosshairMove = (param) => {
      if (!param.point || !param.time) {
        setHoveredCandle(null)
        return
      }

      const hoveredBar = param.seriesData.get(candlestickSeries)
      if (hoveredBar) {
        const matchedCandle =
          candlesRef.current.find((candle) => candle.time === hoveredBar.time) ??
          null
        setHoveredCandle(matchedCandle)
      }
    }

    chart.subscribeCrosshairMove(handleCrosshairMove)

    chartRef.current = chart
    seriesRef.current = candlestickSeries
    pathSeriesRef.current = pathSeries
    markersRef.current = markerPlugin
    boundaryPrimitiveRef.current = new ForecastBoundaryPrimitive()
    candlestickSeries.attachPrimitive(boundaryPrimitiveRef.current)

    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshairMove)
      chart.remove()
      chartRef.current = null
      seriesRef.current = null
      pathSeriesRef.current = null
      markersRef.current = null
      priceLinesRef.current = []
      smaSeriesRef.current = null
      rsiSeriesRef.current = null
      rsiPriceLinesRef.current = []
      boundaryPrimitiveRef.current = null
    }
  }, [])

  useEffect(() => {
    boundaryPrimitiveRef.current?.setBoundaryTime(predictionBoundaryTime)
  }, [predictionBoundaryTime])

  useEffect(() => {
    if (!chartRef.current) {
      return
    }

    if (indicators.sma && !smaSeriesRef.current) {
      smaSeriesRef.current = chartRef.current.addSeries(LineSeries, {
        color: '#7dd3fc',
        lineWidth: 2,
        crosshairMarkerVisible: false,
        lastValueVisible: false,
        priceLineVisible: false,
        pointMarkersVisible: false,
      })
    }

    if (!indicators.sma && smaSeriesRef.current) {
      chartRef.current.removeSeries(smaSeriesRef.current)
      smaSeriesRef.current = null
    }

    if (indicators.rsi && !rsiSeriesRef.current) {
      rsiSeriesRef.current = chartRef.current.addSeries(
        LineSeries,
        {
          color: '#c084fc',
          lineWidth: 2,
          crosshairMarkerVisible: false,
          lastValueVisible: false,
          priceLineVisible: false,
          pointMarkersVisible: false,
          autoscaleInfoProvider: () => ({
            priceRange: {
              minValue: 0,
              maxValue: 100,
            },
          }),
        },
        1,
      )
    }

    if (!indicators.rsi && rsiSeriesRef.current) {
      rsiPriceLinesRef.current.forEach((priceLine) => {
        rsiSeriesRef.current.removePriceLine(priceLine)
      })
      rsiPriceLinesRef.current = []
      chartRef.current.removeSeries(rsiSeriesRef.current)
      rsiSeriesRef.current = null
    }
  }, [indicators])

  useEffect(() => {
    if (!chartRef.current) {
      return
    }

    const panes = chartRef.current.panes()
    if (indicators.rsi && panes[0] && panes[1]) {
      panes[0].setStretchFactor(5)
      panes[1].setStretchFactor(1)
      return
    }

    if (panes[0]) {
      panes[0].setStretchFactor(1)
    }
  }, [indicators.rsi])

  useEffect(() => {
    if (
      !seriesRef.current ||
      !pathSeriesRef.current ||
      !markersRef.current ||
      candles.length === 0
    ) {
      return
    }

    seriesRef.current.setData(candles)

    priceLinesRef.current.forEach((priceLine) => {
      seriesRef.current.removePriceLine(priceLine)
    })
    priceLinesRef.current = []

    pathSeriesRef.current.setData(
      tradeOverlay?.entry && tradeOverlay?.exit
        ? [
            { time: tradeOverlay.entry.time, value: tradeOverlay.entry.price },
            { time: tradeOverlay.exit.time, value: tradeOverlay.exit.price },
          ]
        : [],
    )
    markersRef.current.setMarkers(
      tradeOverlay?.entry && tradeOverlay?.exit
        ? [
            {
              time: tradeOverlay.entry.time,
              position:
                tradeOverlay.direction === 'buy' ? 'belowBar' : 'aboveBar',
              color: '#f3c969',
              shape:
                tradeOverlay.direction === 'buy' ? 'arrowUp' : 'arrowDown',
              text: `Entry ${tradeOverlay.direction.toUpperCase()}`,
            },
            {
              time: tradeOverlay.exit.time,
              position:
                tradeOverlay.direction === 'buy' ? 'aboveBar' : 'belowBar',
              color: tradeOverlay.resultToneColor,
              shape: 'circle',
              text: tradeOverlay.resultLabel,
            },
          ]
        : [],
    )

    if (tradeOverlay?.stopLoss && tradeOverlay?.takeProfit) {
      const stopLossLine = seriesRef.current.createPriceLine({
        price: tradeOverlay.stopLoss,
        color: '#e06262',
        lineWidth: 2,
        lineStyle: 2,
        axisLabelVisible: true,
        title: 'SL',
      })
      const takeProfitLine = seriesRef.current.createPriceLine({
        price: tradeOverlay.takeProfit,
        color: '#38b47b',
        lineWidth: 2,
        lineStyle: 2,
        axisLabelVisible: true,
        title: 'TP',
      })
      priceLinesRef.current = [stopLossLine, takeProfitLine]
    }

    if (smaSeriesRef.current) {
      smaSeriesRef.current.setData(indicators.sma?.data ?? [])
    }

    if (rsiSeriesRef.current) {
      rsiSeriesRef.current.setData(indicators.rsi?.data ?? [])
      rsiPriceLinesRef.current.forEach((priceLine) => {
        rsiSeriesRef.current.removePriceLine(priceLine)
      })
      rsiPriceLinesRef.current = []

      if (indicators.rsi) {
        const upperLine = rsiSeriesRef.current.createPriceLine({
          price: indicators.rsi.upper,
          color: '#e06262',
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: '70',
        })
        const lowerLine = rsiSeriesRef.current.createPriceLine({
          price: indicators.rsi.lower,
          color: '#38b47b',
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: true,
          title: '30',
        })
        rsiPriceLinesRef.current = [upperLine, lowerLine]
      }
    }

    chartRef.current.timeScale().fitContent()
    chartRef.current.timeScale().applyOptions({
      rightOffset: Math.max(8, Math.round(candles.length * 0.25)),
    })
  }, [candles, tradeOverlay, indicators])

  useEffect(() => {
    if (!chartRef.current || candles.length === 0 || jumpToLatestSignal === 0) {
      return
    }

    chartRef.current.timeScale().fitContent()
    chartRef.current.timeScale().applyOptions({
      rightOffset: Math.max(8, Math.round(candles.length * 0.25)),
    })
  }, [candles, jumpToLatestSignal])

  function zoomChart(direction) {
    if (!chartRef.current) {
      return
    }

    const nextBarSpacing =
      direction === 'in'
        ? Math.min(barSpacingRef.current * 1.18, 42)
        : Math.max(barSpacingRef.current / 1.18, 4)

    barSpacingRef.current = nextBarSpacing
    chartRef.current.timeScale().applyOptions({
      barSpacing: nextBarSpacing,
    })
  }

  const displayedCandle = hoveredCandle ?? candles.at(-1) ?? null

  return (
    <div className="chart-frame">
      <div className="crosshair-readout">
        <span className="ohlc-chip">
          <span className="ohlc-label">O</span>
          <span>{displayedCandle ? displayedCandle.open.toFixed(2) : '--'}</span>
        </span>
        <span className="ohlc-chip">
          <span className="ohlc-label">H</span>
          <span>{displayedCandle ? displayedCandle.high.toFixed(2) : '--'}</span>
        </span>
        <span className="ohlc-chip">
          <span className="ohlc-label">L</span>
          <span>{displayedCandle ? displayedCandle.low.toFixed(2) : '--'}</span>
        </span>
        <span className="ohlc-chip">
          <span className="ohlc-label">C</span>
          <span>{displayedCandle ? displayedCandle.close.toFixed(2) : '--'}</span>
        </span>
        <div className="chart-zoom-group" role="group" aria-label="Chart zoom controls">
          <button
            type="button"
            className="chart-zoom-button"
            onClick={() => zoomChart('out')}
            aria-label="Zoom out"
            title="Zoom out"
          >
            <span aria-hidden="true">-</span>
          </button>
          <button
            type="button"
            className="chart-zoom-button"
            onClick={() => zoomChart('in')}
            aria-label="Zoom in"
            title="Zoom in"
          >
            <span aria-hidden="true">+</span>
          </button>
        </div>
        <button
          type="button"
          className="jump-latest-button"
          onClick={onJumpToLatest}
          aria-label="Jump to latest setup"
          title="Jump to latest setup"
        >
          <span className="jump-latest-frame" aria-hidden="true">
            <span className="jump-latest-icon">
              <span className="jump-grid" />
              <span className="jump-candles">
                <span className="jump-candle up" />
                <span className="jump-candle down" />
                <span className="jump-candle up compact" />
              </span>
              <span className="jump-arrow" />
            </span>
            <span className="jump-caption">Latest</span>
          </span>
        </button>
      </div>
      <div className="chart-surface" ref={containerRef} />
    </div>
  )
}
