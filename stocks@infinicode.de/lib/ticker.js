import { isNullOrEmpty } from './data.js'
import { currencyPrefix, displayQuote } from './quoteRow.js'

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
