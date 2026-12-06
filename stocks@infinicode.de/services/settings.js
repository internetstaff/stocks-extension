import GLib from 'gi://GLib'

import { decodeBase64JsonOrDefault, isNullOrEmpty, isNullOrUndefined } from '../lib/data.js'
import {
  createDefaultPortfolioData, createDefaultSymbolData, STOCKS_PORTFOLIOS, STOCKS_REFRESH_INTERVAL, STOCKS_SELECTED_PORTFOLIO,
  STOCKS_SHOW_OFF_MARKET_TICKER_PRICES, STOCKS_SYMBOL_PAIRS, STOCKS_TICKER_DISPLAY_VARIATION, STOCKS_TICKER_INTERVAL,
  STOCKS_TICKER_STOCK_AMOUNT, STOCKS_TRANSACTIONS, STOCKS_USE_PROVIDER_INSTRUMENT_NAMES, STOCKS_YAHOO_META,
  POSITION_IN_PANEL_KEY, convertOldSettingsFormat, ensureHealthyStockItemStructure, isOldSettingsFormat, migratePortfolios, normalizePortfolios
} from '../lib/settingsData.js'

export * from '../lib/settingsData.js'

export const SettingsHandler = class SettingsHandler {
  constructor (settings) {
    if (!settings) {
      throw new Error('SettingsHandler requires settings parameter in constructor')
    }
    this._settingsInstance = settings
  }

  get position_in_panel () {
    return this._settings.get_enum(POSITION_IN_PANEL_KEY)
  }

  set position_in_panel (value) {
    this._settings.set_enum(POSITION_IN_PANEL_KEY, value)
  }

  get symbol_pairs () {
    const rawString = this._settings.get_string(STOCKS_SYMBOL_PAIRS)
    const stockItems = this._validateStockItems(rawString)

    if (isNullOrEmpty(stockItems)) {
      this._settings.set_string(STOCKS_SYMBOL_PAIRS, GLib.base64_encode(JSON.stringify(createDefaultSymbolData())))
      return createDefaultSymbolData()
    }

    return stockItems
  }

  set symbol_pairs (value) {
    this._settings.set_string(STOCKS_SYMBOL_PAIRS, GLib.base64_encode(JSON.stringify(value)))
  }

  get portfolios () {
    const rawString = this._settings.get_string(STOCKS_PORTFOLIOS)
    return this._validatePortfolioItems(rawString)
  }

  set portfolios (value) {
    this._settings.set_string(STOCKS_PORTFOLIOS, GLib.base64_encode(JSON.stringify(value)))
  }

  get transactions () {
    const rawString = this._settings.get_string(STOCKS_TRANSACTIONS)
    return decodeBase64JsonOrDefault(rawString, {})
  }

  set transactions (value) {
    this._settings.set_string(STOCKS_TRANSACTIONS, GLib.base64_encode(JSON.stringify(value)))
  }

  get ticker_interval () {
    return this._settings.get_int(STOCKS_TICKER_INTERVAL)
  }

  set ticker_interval (value) {
    this._settings.set_int(STOCKS_TICKER_INTERVAL, value)
  }

  get refresh_interval () {
    const valueInMinutes = this._settings.get_int(STOCKS_REFRESH_INTERVAL)
    if (isNullOrUndefined(valueInMinutes) || valueInMinutes < 5) {
      // Reset to default of 15m to avoid hammering providers
      this._settings.set_int(STOCKS_REFRESH_INTERVAL, 15)
      return 15
    }
    return valueInMinutes
  }

  set refresh_interval (value) {
    this._settings.set_int(STOCKS_REFRESH_INTERVAL, value)
  }

  get ticker_stock_amount () {
    return this._settings.get_int(STOCKS_TICKER_STOCK_AMOUNT)
  }

  set ticker_stock_amount (value) {
    this._settings.set_int(STOCKS_TICKER_STOCK_AMOUNT, value)
  }

  get ticker_display_variation () {
    return this._settings.get_enum(STOCKS_TICKER_DISPLAY_VARIATION)
  }

  set ticker_display_variation (value) {
    this._settings.set_enum(STOCKS_TICKER_DISPLAY_VARIATION, value)
  }

  get show_ticker_off_market_prices () {
    return this._settings.get_boolean(STOCKS_SHOW_OFF_MARKET_TICKER_PRICES)
  }

  set show_ticker_off_market_prices (value) {
    this._settings.set_boolean(STOCKS_SHOW_OFF_MARKET_TICKER_PRICES, value)
  }

  get use_provider_instrument_names () {
    return this._settings.get_boolean(STOCKS_USE_PROVIDER_INSTRUMENT_NAMES)
  }

  set use_provider_instrument_names (value) {
    this._settings.set_boolean(STOCKS_USE_PROVIDER_INSTRUMENT_NAMES, value)
  }

  get selected_portfolio () {
    return this._settings.get_string(STOCKS_SELECTED_PORTFOLIO)
  }

  set selected_portfolio (v) {
    this._settings.set_string(STOCKS_SELECTED_PORTFOLIO, v)
  }

  get yahoo_meta () {
    const rawString = this._settings.get_string(STOCKS_YAHOO_META)
    return decodeBase64JsonOrDefault(rawString, {})
  }

  set yahoo_meta (value) {
    this._settings.set_string(STOCKS_YAHOO_META, GLib.base64_encode(JSON.stringify(value)))
  }

  get _settings () {
    return this._settingsInstance
  }

  connect (identifier, onChange) {
    return this._settings.connect(identifier, onChange)
  }

  disconnect (connectId) {
    this._settings.disconnect(connectId)
  }

  symbolsByPortfolio (portfolioId) {
    return ((this.portfolios || []).find(item => item.id === portfolioId) || {}).symbols || []
  }

  updatePortfolioById (portfolioId, name = null, symbols = null) {
    const portfolios = this.portfolios
    const portfolio = portfolios.find(item => item.id === portfolioId)
    if (portfolio) {
      if (symbols) {
        portfolio.symbols = symbols
      }

      if (name) {
        portfolio.name = name
      }
    }

    this.portfolios = portfolios
  }

  // Moves a symbol and its transactions to another portfolio. If the target already
  // lists the symbol, the transactions are merged into it.
  moveSymbolToPortfolio (symbol, sourcePortfolioId, targetPortfolioId) {
    if (sourcePortfolioId === targetPortfolioId) {
      return false
    }

    const portfolios = this.portfolios
    const source = portfolios.find(item => item.id === sourcePortfolioId)
    const target = portfolios.find(item => item.id === targetPortfolioId)
    const symbolItem = source && (source.symbols || []).find(item => item.symbol === symbol)

    if (!symbolItem || !target) {
      return false
    }

    source.symbols = source.symbols.filter(item => item !== symbolItem)
    target.symbols = target.symbols || []

    if (!target.symbols.some(item => item.symbol === symbol)) {
      target.symbols.push(symbolItem)
    }

    const transactions = this.transactions

    // keep transactions where they are while the source portfolio still lists the same symbol
    if (!source.symbols.some(item => item.symbol === symbol)) {
      const sourceTransactions = transactions[sourcePortfolioId] || {}
      const moved = sourceTransactions[symbol]

      if (moved && moved.length) {
        const targetTransactions = transactions[targetPortfolioId] || {}
        targetTransactions[symbol] = (targetTransactions[symbol] || []).concat(moved)
        transactions[targetPortfolioId] = targetTransactions
      }

      delete sourceTransactions[symbol]
    }

    // transactions first: a failure in between leaves the stock listed in both rather than losing data
    this.transactions = transactions
    this.portfolios = portfolios

    return true
  }

  _validateStockItems (rawString) {
    let stockItems = this._migrateStockItemsFromV1Structure(rawString)

    if (isNullOrEmpty(stockItems)) {
      stockItems = decodeBase64JsonOrDefault(rawString, createDefaultSymbolData())
    }

    return this._ensureHealthyStockItemStructure(stockItems)
  }

  _validatePortfolioItems (rawString) {
    if (!rawString) {
      // try migration from old stuff
      const migrated = migratePortfolios(this.symbol_pairs)

      this._settings.set_string(STOCKS_PORTFOLIOS, GLib.base64_encode(JSON.stringify(migrated)))

      return migrated
    }

    return normalizePortfolios(decodeBase64JsonOrDefault(rawString, createDefaultPortfolioData()))
  }

  _migrateStockItemsFromV1Structure (rawString) {
    /****
     * For backwards compatiblity intercept here if it contains certain string -&&- && -§§-
     * if we found old format convert to new format and save
     */
    if (isOldSettingsFormat(rawString)) {
      try {
        let newData = convertOldSettingsFormat(rawString)

        if (!newData || !newData.length) {
          newData = createDefaultSymbolData()
        }

        this._settings.set_string(STOCKS_SYMBOL_PAIRS, GLib.base64_encode(JSON.stringify(newData)))

        return newData
      } catch (e) {
        return createDefaultSymbolData()
      }
    }
  }

  _ensureHealthyStockItemStructure (stockItems) {
    return ensureHealthyStockItemStructure(stockItems)
  }
}
