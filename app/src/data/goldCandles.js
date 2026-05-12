function createGoldCandles() {
  const candles = []
  const baseTime = Date.UTC(2025, 0, 6, 0, 0, 0) / 1000
  let currentClose = 2321.4

  for (let index = 0; index < 160; index += 1) {
    const time = baseTime + index * 60 * 60
    const drift = Math.sin(index / 4.6) * 4.8 + Math.cos(index / 9.2) * 3.2
    const open = Number((currentClose + Math.sin(index / 3.1) * 1.9).toFixed(2))
    const close = Number((open + drift * 0.58).toFixed(2))
    const high = Number((Math.max(open, close) + 3.1 + (index % 4) * 0.42).toFixed(2))
    const low = Number((Math.min(open, close) - 2.8 - (index % 3) * 0.38).toFixed(2))

    candles.push({
      time,
      open,
      high,
      low,
      close,
      timeLabel: new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: false,
        timeZone: 'UTC',
      }).format(time * 1000),
    })

    currentClose = close
  }

  return candles
}

export const goldCandles = createGoldCandles()
