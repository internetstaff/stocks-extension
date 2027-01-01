import { isNullOrEmpty, isNullOrUndefined, roundOrDefault } from './data.js'
import { currencyPrefix, displayQuote } from './quoteRow.js'
import { Translations } from './translations.js'

// Values of the ticker-display-variation setting
export const TICKER_VARIATION = {
  COMPACT: 0,
  REGULAR: 1,
  TREMENDOUS: 2,
  MINIMAL: 3
}

// All ticker enabled symbols over all portfolios
export const getEnabledSymbols = portfolios => {
  const tickerEnabledItems = []

  portfolios.forEach(item => item.symbols.forEach(item => {
    if (item.showInTicker) {
      tickerEnabledItems.push(item)
    }
  }))

  return tickerEnabledItems
}

// The amount comes from a setting without a schema range, anything below 1 (or not a number) shows a single item
const normalizeAmount = amount => Math.max(1, Math.floor(Number(amount)) || 1)

export const getBatchCount = (itemCount, amount) => Math.ceil(itemCount / normalizeAmount(amount))

export const getBatch = (items, index, amount) => {
  if (isNullOrEmpty(items)) {
    return []
  }

  amount = normalizeAmount(amount)

  const batchCount = getBatchCount(items.length, amount)
  const normalizedIndex = ((index % batchCount) + batchCount) % batchCount
  const start = normalizedIndex * amount

  const batch = []
  for (let i = 0; i < amount; i++) {
    batch.push(items[(start + i) % items.length])
  }

  return batch
}

const FAILED_FETCH_RETRY_MS = 60 * 1000

// Without a connection the quotes are missing or carry no price at all, retry those early instead of keeping them for the whole refresh interval
export const shouldFetchQuotes = ({ quoteSummaries, elapsedMs, refreshIntervalMs }) => {
  if (!quoteSummaries) {
    return true
  }

  const fetchFailed = quoteSummaries.every(item => isNullOrUndefined(item.Close))

  return elapsedMs >= (fetchFailed ? Math.min(FAILED_FETCH_RETRY_MS, refreshIntervalMs) : refreshIntervalMs)
}

export const generateTickerInformation = (quoteSummary, showOffMarketPrices) => {
  const { price, change, changePercent, marketTag } = displayQuote(quoteSummary, showOffMarketPrices)

  return {
    name: quoteSummary.FullName,
    currencySymbol: currencyPrefix(quoteSummary.CurrencySymbol),
    price,
    change,
    changePercent,
    marketTag,
    symbol: quoteSummary.Symbol
  }
}

// What a ticker item shows in the given variation. `nested` keeps the price and change in a box of their own,
// `twoLines` puts that box below the name.
export const buildTickerModel = (quoteSummary, variation, showOffMarketPrices) => {
  const { name, symbol, currencySymbol, price, change, changePercent, marketTag } = generateTickerInformation(quoteSummary, showOffMarketPrices)
  const shared = { price: `${currencySymbol}${roundOrDefault(price)}`, direction: change, marketTag }

  switch (variation) {
    case TICKER_VARIATION.COMPACT:
      return { ...shared, styleClass: 'compact', twoLines: false, nested: false, name, change: `${roundOrDefault(change)}  ${roundOrDefault(changePercent)}%` }

    case TICKER_VARIATION.MINIMAL:
      return { ...shared, styleClass: 'compact', twoLines: false, nested: false, name: symbol, change: null }

    default: {
      const twoLines = variation === TICKER_VARIATION.TREMENDOUS

      return {
        ...shared,
        styleClass: twoLines ? 'tremendous' : 'regular',
        twoLines,
        nested: true,
        name: name || Translations.UNKNOWN,
        change: `(${currencySymbol}${roundOrDefault(change)} | ${roundOrDefault(changePercent)}%)`
      }
    }
  }
}
