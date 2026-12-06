import { isNullOrUndefined } from '../data.js'
import { FINANCE_PROVIDER, MARKET_STATES } from '../meta/generic.js'

// Yahoo often omits currencySymbol but always sends the ISO code (e.g. "USD")
const currencySymbolFor = priceData => {
  if (priceData.currencySymbol) {
    return priceData.currencySymbol
  }

  if (!priceData.currency) {
    return null
  }

  // Subunit codes (GBp pence, ZAc cents, ILA agorot) are not ISO currencies; Intl would fold GBp into GBP and show £ for pence
  if (priceData.currency !== priceData.currency.toUpperCase() || priceData.currency === 'ILA') {
    return priceData.currency
  }

  try {
    const part = new Intl.NumberFormat(undefined, { style: 'currency', currency: priceData.currency, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0).find(item => item.type === 'currency')

    return part ? part.value : priceData.currency
  } catch (e) {
    return priceData.currency
  }
}

export const QuoteSummary = class QuoteSummary {
  constructor (symbol, provider, name, error) {
    this.Name = name
    this.FullName = null
    this.Symbol = symbol
    this.Provider = provider
    this.Timestamp = null
    this.Change = null
    this.ChangePercent = null
    this.PreviousClose = null
    this.Close = null
    this.Open = null
    this.Low = null
    this.High = null
    this.Volume = null
    this.CurrencySymbol = null
    this.ExchangeName = null

    this.MarketState = null

    this.PreMarketPrice = null
    this.PreMarketChange = null
    this.PreMarketChangePercent = null
    this.PreMarketTimestamp = null

    this.PostMarketPrice = null
    this.PostMarketChange = null
    this.PostMarketChangePercent = null
    this.PostMarketTimestamp = null

    this.Error = error
  }
}

export const createQuoteSummaryFromYahooQuoteListData = ({ symbolsWithFallbackName, quoteListData, error }) => {
  const quotes = []

  symbolsWithFallbackName.forEach(symbolWithFallbackName => {
    const { symbol, fallbackName, forceFallbackName } = symbolWithFallbackName
    const quoteData = quoteListData?.quoteResponse?.result?.find(quoteResult => quoteResult.symbol?.toUpperCase() === symbol?.toUpperCase())

    const sanitizedQuoteData = {}

    Object.keys(quoteData || {}).forEach(field => {
      const value = quoteData[field]

      sanitizedQuoteData[field] = value

      if (typeof value === 'number' && field?.includes('Percent')) {
        sanitizedQuoteData[field] = value / 100
      }
    })

    const quoteSummary = createQuoteSummaryFromYahooData({ symbol, quoteData: { quoteSummary: { result: [{ price: sanitizedQuoteData }] } }, error })

    if (!quoteSummary.FullName || forceFallbackName) {
      quoteSummary.FullName = fallbackName
    }

    quotes.push(quoteSummary)
  })

  return quotes
}

export const createQuoteSummaryFromYahooData = ({ symbol, quoteData, error }) => {
  const newObject = new QuoteSummary(symbol, FINANCE_PROVIDER.YAHOO)
  newObject.Error = error

  if (quoteData?.quoteSummary) {
    if (quoteData.quoteSummary.result) {
      const priceData = (quoteData.quoteSummary.result[0] || {}).price || {}

      newObject.FullName = priceData.longName

      if (priceData.regularMarketTime) {
        newObject.Timestamp = priceData.regularMarketTime * 1000
      }

      if (!isNullOrUndefined(priceData.regularMarketChangePercent)) {
        newObject.ChangePercent = priceData.regularMarketChangePercent * 100
      }

      newObject.Change = priceData.regularMarketChange
      newObject.PreviousClose = priceData.regularMarketPreviousClose
      newObject.Close = priceData.regularMarketPrice
      newObject.Open = priceData.regularMarketOpen
      newObject.Low = priceData.regularMarketDayLow
      newObject.High = priceData.regularMarketDayHigh
      newObject.Volume = priceData.regularMarketVolume
      newObject.CurrencySymbol = currencySymbolFor(priceData)
      newObject.ExchangeName = priceData.exchangeName || priceData.fullExchangeName

      newObject.MarketState = priceData.marketState

      newObject.PreMarketPrice = priceData.preMarketPrice
      newObject.PreMarketChange = priceData.preMarketChange
      newObject.PreMarketChangePercent = isNullOrUndefined(priceData.preMarketChangePercent) ? null : priceData.preMarketChangePercent * 100

      if (priceData.preMarketTime) {
        newObject.PreMarketTimestamp = priceData.preMarketTime * 1000
      }

      newObject.PostMarketPrice = priceData.postMarketPrice
      newObject.PostMarketChange = priceData.postMarketChange
      newObject.PostMarketChangePercent = isNullOrUndefined(priceData.postMarketChangePercent) ? null : priceData.postMarketChangePercent * 100

      if (priceData.postMarketTime) {
        newObject.PostMarketTimestamp = priceData.postMarketTime * 1000
      }

      if (newObject.MarketState === MARKET_STATES.PRE && !hasFreshOffMarketQuote(newObject.PreMarketPrice, newObject.PreMarketTimestamp, newObject.Timestamp)) {
        newObject.MarketState = MARKET_STATES.PRE_WITHOUT_DATA
      }

      if (newObject.MarketState === MARKET_STATES.POST && !hasFreshOffMarketQuote(newObject.PostMarketPrice, newObject.PostMarketTimestamp, newObject.Timestamp)) {
        newObject.MarketState = MARKET_STATES.POST_WITHOUT_DATA
      }
    }

    if (quoteData.quoteSummary.error && quoteData.quoteSummary.error.description) {
      newObject.Error = quoteData.quoteSummary.error.description
    }
  }

  return newObject
}

// For thinly traded symbols Yahoo keeps sending the last pre/post-market quote it has, even when that is days old.
// Only trust an off-market quote that is newer than the latest regular-session quote.
const hasFreshOffMarketQuote = (price, timestamp, regularTimestamp) => {
  if (isNullOrUndefined(price)) {
    return false
  }

  // an off-market price we cannot date might be days old, so it is not shown
  if (!timestamp) {
    return false
  }

  if (!regularTimestamp) {
    return true
  }

  return timestamp > regularTimestamp
}
