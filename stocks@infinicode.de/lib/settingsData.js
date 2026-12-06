import { FINANCE_PROVIDER } from './meta/generic.js'
import { isNullOrUndefined } from './data.js'

export const POSITION_IN_PANEL_KEY = 'position-in-panel'
export const STOCKS_SYMBOL_PAIRS = 'symbol-pairs'
export const STOCKS_PORTFOLIOS = 'portfolios'
export const STOCKS_TRANSACTIONS = 'transactions'
export const STOCKS_TICKER_INTERVAL = 'ticker-interval'
export const STOCKS_REFRESH_INTERVAL = 'refresh-interval'
export const STOCKS_SHOW_OFF_MARKET_TICKER_PRICES = 'show-ticker-off-market-prices'
export const STOCKS_TICKER_STOCK_AMOUNT = 'ticker-stock-amount'
export const STOCKS_SELECTED_PORTFOLIO = 'selected-portfolio'
export const STOCKS_TICKER_DISPLAY_VARIATION = 'ticker-display-variation'
export const STOCKS_USE_PROVIDER_INSTRUMENT_NAMES = 'use-provider-instrument-names'
export const STOCKS_YAHOO_META = 'yahoo-meta'

// Factories, so callers can never mutate shared module level defaults
export const createDefaultSymbolData = () => [
  {
    symbol: 'BABA',
    name: 'Alibaba (NY)',
    showInTicker: true,
    provider: FINANCE_PROVIDER.YAHOO
  }
]

export const createDefaultPortfolioData = () => [
  {
    id: 'e3e619c6c567328e22f79bfd647b3003',
    name: 'List 1',
    symbols: createDefaultSymbolData()
  }
]

export const isOldSettingsFormat = rawString => rawString.includes('-&&-') && rawString.includes('-§§-')

// Entries without a symbol (e.g. from a trailing separator) are dropped, they would only produce requests for an empty symbol
export const convertOldSettingsFormat = rawString => rawString.split('-&&-').map(symbolPairString => ({
  name: symbolPairString.split('-§§-')[0],
  symbol: symbolPairString.split('-§§-')[1],
  showInTicker: true,
  provider: FINANCE_PROVIDER.YAHOO
})).filter(item => item.symbol)

export const migratePortfolios = symbols => [
  {
    ...createDefaultPortfolioData()[0],
    symbols
  }
]

export const ensureHealthyStockItemStructure = stockItems => stockItems.map(item => ({
  name: item.name || '',
  symbol: item.symbol || '',
  showInTicker: isNullOrUndefined(item.showInTicker) ? true : item.showInTicker,
  provider: item.provider || FINANCE_PROVIDER.YAHOO
}))

// Earlier defaults nested the symbol list inside another array ([[symbol]]), flatten that if it was ever stored
export const normalizePortfolios = portfolios => Array.isArray(portfolios)
  ? portfolios.map(portfolio => Array.isArray(portfolio?.symbols) ? { ...portfolio, symbols: portfolio.symbols.flat() } : portfolio)
  : portfolios
