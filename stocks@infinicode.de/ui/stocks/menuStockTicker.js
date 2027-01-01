import Clutter from 'gi://Clutter'
import Gio from 'gi://Gio'
import GObject from 'gi://GObject'
import Pango from 'gi://Pango'
import St from 'gi://St'
import { boxOrientation } from '../compat.js'

import { buildTickerModel, getBatch, getBatchCount, getEnabledSymbols, shouldFetchQuotes } from '../../lib/ticker.js'
import { getStockColorStyleClass, isNullOrEmpty } from '../../lib/data.js'
import { STOCKS_PORTFOLIOS, STOCKS_SYMBOL_PAIRS, STOCKS_TICKER_INTERVAL, STOCKS_USE_PROVIDER_INSTRUMENT_NAMES } from '../../services/settings.js'

import { Translations } from '../../lib/translations.js'
import * as FinanceService from '../../services/financeService.js'

import { FINANCE_PROVIDER } from '../../lib/meta/generic.js'

export const MenuStockTicker = GObject.registerClass({
  GTypeName: 'StockExtension_MenuStockTicker'
}, class MenuStockTicker extends St.BoxLayout {
  _init (settings) {
    super._init({
      style_class: 'menu-stock-ticker',
      y_align: Clutter.ActorAlign.CENTER,
      reactive: true
    })

    this._visibleStockIndex = 0
    this._toggleDisplayTimeout = null
    this._settingsChangedId = null
    this._showLoadingInfoTimeoutId = null
    this._cancellable = new Gio.Cancellable()
    this._quoteSummariesCache = null
    this._lastFetchTime = 0

    this._settings = settings
    this._sync().catch(e => console.error(e))

    this.connect('destroy', this._onDestroy.bind(this))
    this.connect('button-press-event', this._onPress.bind(this))

    this._settingsChangedId = this._settings.connect('changed', (value, key) => {
      // Invalidate cache if symbols changed
      if (key === STOCKS_SYMBOL_PAIRS || key === STOCKS_PORTFOLIOS || key === STOCKS_USE_PROVIDER_INSTRUMENT_NAMES) {
        this._lastFetchTime = 0
      }

      // Ticker interval - restart timer instead of syncing
      if (key === STOCKS_TICKER_INTERVAL) {
        this._registerTimeout(false)
        return
      }

      this._sync().catch(e => console.error(e))
    })

    this._registerTimeout(false)
  }

  _getEnabledSymbols () {
    return getEnabledSymbols(this._settings.portfolios)
  }

  refresh () {
    this._lastFetchTime = 0
    this._sync().catch(e => console.error(e))
  }

  async _sync () {
    const tickerEnabledItems = this._getEnabledSymbols()

    if (isNullOrEmpty(tickerEnabledItems)) {
      this._showInfoMessage(Translations.EMPTY_TICKER_TEXT)
      return
    }

    const now = Date.now()
    const refreshIntervalMs = (this._settings.refresh_interval || 15) * 60 * 1000
    const shouldFetch = shouldFetchQuotes({
      quoteSummaries: this._quoteSummariesCache,
      elapsedMs: now - this._lastFetchTime,
      refreshIntervalMs
    })

    if (shouldFetch) {
      this._lastFetchTime = now

      // An overlapping sync would otherwise leave its timer behind, which then replaces the loaded ticker with the loading info
      if (this._showLoadingInfoTimeoutId) {
        clearTimeout(this._showLoadingInfoTimeoutId)
      }

      this._showLoadingInfoTimeoutId = setTimeout(this._showInfoMessage.bind(this), 500)

      const [yahooQuoteSummaries, otherQuoteSummaries] = await Promise.all([
        FinanceService.getQuoteSummaryList({
          symbolsWithFallbackName: tickerEnabledItems.filter(item => item.provider === FINANCE_PROVIDER.YAHOO).map(symbolData => ({ ...symbolData, fallbackName: symbolData.name })),
          provider: FINANCE_PROVIDER.YAHOO,
          settings: this._settings,
          cancellable: this._cancellable
        }),

        Promise.all(tickerEnabledItems.filter(item => item.provider !== FINANCE_PROVIDER.YAHOO).map(symbolData => FinanceService.getQuoteSummary({
          ...symbolData,
          fallbackName: symbolData.name,
          settings: this._settings,
          cancellable: this._cancellable
        })))
      ])

      clearTimeout(this._showLoadingInfoTimeoutId)

      this._quoteSummariesCache = [...yahooQuoteSummaries, ...otherQuoteSummaries]
    }

    const tickerBatch = getBatch(tickerEnabledItems, this._visibleStockIndex, this._settings.ticker_stock_amount)
    this._createMenuTicker({ tickerBatch, quoteSummaries: this._quoteSummariesCache })
  }

  _createMenuTicker ({ tickerBatch, quoteSummaries }) {
    this.destroy_all_children()

    tickerBatch.forEach((symbolData) => {
      const { symbol, provider } = symbolData

      const quoteSummary = quoteSummaries?.find(item => item.Symbol === symbol && item.Provider === provider)

      if (!quoteSummary) {
        return
      }

      this.add_child(this._createTickerItemBox(quoteSummary))
    })
  }

  _createTickerItemBox (quoteSummary) {
    const model = buildTickerModel(quoteSummary, this._settings.ticker_display_variation, this._settings.show_ticker_off_market_prices)
    const { styleClass, twoLines, nested, name, price, change, direction, marketTag } = model
    const quoteColorStyleClass = getStockColorStyleClass(direction)
    const yAlign = twoLines ? Clutter.ActorAlign.START : Clutter.ActorAlign.CENTER

    const stockInfoBox = new St.BoxLayout({
      style_class: `stock-info-box ${styleClass}`,
      ...boxOrientation(twoLines ? Clutter.Orientation.VERTICAL : Clutter.Orientation.HORIZONTAL),
      y_align: yAlign,
      y_expand: !nested
    })

    stockInfoBox.add_child(this._createLabel({ style_class: 'ticker-stock-name-label', text: name, y_align: yAlign, y_expand: !nested }))

    let quoteBox = stockInfoBox

    if (nested) {
      quoteBox = new St.BoxLayout({ style_class: 'stock-quote-box', y_align: Clutter.ActorAlign.START })
      stockInfoBox.add_child(quoteBox)
    }

    quoteBox.add_child(this._createLabel({
      style_class: `ticker-stock-quote-label fwb ${quoteColorStyleClass}`,
      text: price,
      y_align: yAlign,
      y_expand: true
    }))

    if (change !== null) {
      quoteBox.add_child(this._createLabel({
        style_class: `ticker-stock-quote-change-label fwb ${quoteColorStyleClass}`,
        text: change,
        y_align: yAlign,
        y_expand: true
      }))
    }

    if (marketTag) {
      quoteBox.add_child(this._createLabel({ style_class: 'ticker-market-tag', text: marketTag, y_align: Clutter.ActorAlign.CENTER }))
    }

    return stockInfoBox
  }

  _createLabel (props) {
    const label = new St.Label(props)
    label.get_clutter_text().set_ellipsize(Pango.EllipsizeMode.NONE)

    return label
  }

  _showInfoMessage (message) {
    this.destroy_all_children()

    const infoMessageBin = new St.Bin({
      style_class: 'info-message-bin',
      x_expand: true,
      y_expand: true,
      child: new St.Label({
        style_class: `tac`,
        text: message || Translations.LOADING_DATA
      })
    })

    this.add_child(infoMessageBin)
  }

  _onPress (actor, event) {
    // left click === 1, middle click === 2, right click === 3
    const buttonID = event.get_button()

    if (buttonID === 2 || buttonID === 3) {
      this._lastFetchTime = 0 // Force refresh on next sync
      this._registerTimeout()

      // avoid propagation
      return true
    }
  }

  _registerTimeout (toggleImmediately = true) {
    if (this._toggleDisplayTimeout) {
      clearInterval(this._toggleDisplayTimeout)
      this._toggleDisplayTimeout = null
    }

    if (toggleImmediately) {
      this._showNextStock()
    }

    this._toggleDisplayTimeout = setInterval(() => {
      this._showNextStock()
    }, (this._settings.ticker_interval || 10) * 1000)
  }

  _showNextStock () {
    const enabled = this._getEnabledSymbols()
    const batchCount = getBatchCount(enabled.length, this._settings.ticker_stock_amount)
    this._visibleStockIndex = (this._visibleStockIndex + 1) % Math.max(batchCount, 1)
    this._sync().catch(e => console.error(e))
  }

  _onDestroy () {
    this._cancellable.cancel()

    if (this._toggleDisplayTimeout) {
      clearInterval(this._toggleDisplayTimeout)
    }

    if (this._settingsChangedId) {
      this._settings.disconnect(this._settingsChangedId)
    }

    if (this._showLoadingInfoTimeoutId) {
      clearTimeout(this._showLoadingInfoTimeoutId)
    }
  }
})
