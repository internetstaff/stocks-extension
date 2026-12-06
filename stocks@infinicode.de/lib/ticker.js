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

export const getBatchCount = (itemCount, amount) => Math.ceil(itemCount / amount)

export const getBatch = (items, index, amount) => {
  if (isNullOrEmpty(items)) {
    return []
  }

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
