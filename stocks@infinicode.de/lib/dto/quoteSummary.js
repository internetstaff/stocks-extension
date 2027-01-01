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

// One quote per requested symbol, in the same order. Symbols missing in the answer get an empty quote.
export const createQuoteSummariesFromYahooData = ({ symbols, quoteListData, useProviderNames = true, error }) => symbols.map(({ symbol, name }) => {
  const quote = quoteListData?.quoteResponse?.result?.find(item => item.symbol?.toUpperCase() === symbol?.toUpperCase())
  const quoteSummary = createQuoteSummaryFromYahooData({ symbol, quote, error })

  if (!quoteSummary.FullName || !useProviderNames) {
    quoteSummary.FullName = name
  }

  return quoteSummary
})

const toMillis = seconds => seconds ? seconds * 1000 : null

// quote is an entry of Yahoo's quote list
export const createQuoteSummaryFromYahooData = ({ symbol, quote, error }) => {
  const newObject = new QuoteSummary(symbol, FINANCE_PROVIDER.YAHOO)
  newObject.Error = error

  if (!quote) {
    return newObject
  }

  newObject.FullName = quote.longName
  newObject.Timestamp = toMillis(quote.regularMarketTime)
  newObject.Change = quote.regularMarketChange
  newObject.ChangePercent = quote.regularMarketChangePercent
  newObject.PreviousClose = quote.regularMarketPreviousClose
  newObject.Close = quote.regularMarketPrice
  newObject.Open = quote.regularMarketOpen
  newObject.Low = quote.regularMarketDayLow
  newObject.High = quote.regularMarketDayHigh
  newObject.Volume = quote.regularMarketVolume
  newObject.CurrencySymbol = currencySymbolFor(quote)
  newObject.ExchangeName = quote.exchangeName || quote.fullExchangeName
  newObject.MarketState = quote.marketState

  newObject.PreMarketPrice = quote.preMarketPrice
  newObject.PreMarketChange = quote.preMarketChange
  newObject.PreMarketChangePercent = quote.preMarketChangePercent
  newObject.PreMarketTimestamp = toMillis(quote.preMarketTime)

  newObject.PostMarketPrice = quote.postMarketPrice
  newObject.PostMarketChange = quote.postMarketChange
  newObject.PostMarketChangePercent = quote.postMarketChangePercent
  newObject.PostMarketTimestamp = toMillis(quote.postMarketTime)

  if (newObject.MarketState === MARKET_STATES.PRE && !hasFreshOffMarketQuote(newObject.PreMarketPrice, newObject.PreMarketTimestamp, newObject.Timestamp)) {
    newObject.MarketState = MARKET_STATES.PRE_WITHOUT_DATA
  }

  if (newObject.MarketState === MARKET_STATES.POST && !hasFreshOffMarketQuote(newObject.PostMarketPrice, newObject.PostMarketTimestamp, newObject.Timestamp)) {
    newObject.MarketState = MARKET_STATES.POST_WITHOUT_DATA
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
