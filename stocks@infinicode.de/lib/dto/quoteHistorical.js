export const QuoteHistorical = class QuoteHistorical {
  constructor () {
    this.MarketStart = null
    this.MarketEnd = null
    this.Data = []
    this.VolumeData = []
    this.Error = null
  }
}

export const createQuoteHistoricalFromYahooData = (responseData, error) => {
  const newObject = new QuoteHistorical()

  newObject.Error = error

  if (responseData && responseData.chart && responseData.chart.result) {
    const result = responseData.chart.result[0] || {}
    const quote = result.indicators?.quote?.[0]
    // without timestamps or a quote series (e.g. no trading data for the range) the chart gets an empty series
    const timestamps = quote ? result.timestamp || [] : []
    const quotes = quote?.close || []
    const volumes = quote?.volume || []

    newObject.Data = []
    newObject.VolumeData = []

    timestamps.forEach((timestamp, index) => {
      newObject.Data.push([timestamp * 1000, quotes[index]])
      newObject.VolumeData.push([timestamp * 1000, volumes[index]])
    })

    if (result.meta?.tradingPeriods?.length && result.meta.tradingPeriods[0]?.length) {
      // there can be multiple tradingPeriods and multiple entries inside a tradingPeriod for each time series entry
      // afaik japan have a break, maybe they have two periods then

      const tradingPeriods = result.meta.tradingPeriods
      const firstTradingPeriod = tradingPeriods[0]
      const lastTradingPeriod = tradingPeriods[tradingPeriods.length - 1]

      // get start from very first trading period
      newObject.MarketStart = firstTradingPeriod[0].start * 1000

      // get end from very latest trading period
      newObject.MarketEnd = lastTradingPeriod[lastTradingPeriod.length - 1].end * 1000
    }
  }

  return newObject
}
