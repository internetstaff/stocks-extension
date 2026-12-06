import Clutter from 'gi://Clutter'
import GObject from 'gi://GObject'
import St from 'gi://St'
import { boxOrientation } from '../../helpers/compat.js'

import { fallbackIfNaN, formatChange, formatMoney, formatPercent, formatDateTime, isNullOrUndefined, getStockColorStyleClass } from '../../helpers/data.js'
import { Translations } from '../../helpers/translations.js'
import { MARKET_STATES } from '../../services/meta/generic.js'

export const StockDetails = GObject.registerClass({
  GTypeName: 'StockExtension_StockDetails'
}, class StockDetails extends St.BoxLayout {
  _init ({ quoteSummary }) {
    super._init({
      style_class: 'stock-details',
      x_expand: true,
      y_expand: false,
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    this._sync({ quoteSummary })
  }

  _sync ({ quoteSummary }) {
    this.add_child(this._createHeaderBox({ quoteSummary }))

    if (!quoteSummary.Error) {
      this.add_child(this._createFiguresGrid({ quoteSummary }))
      this.add_child(this._createFooter({ quoteSummary }))
    }
  }

  _createHeaderBox ({ quoteSummary }) {
    const headerBox = new St.BoxLayout({
      style_class: 'header-box',
      x_expand: true,
      y_align: Clutter.ActorAlign.CENTER
    })

    if (quoteSummary.Error) {
      headerBox.add_child(new St.Label({ style_class: 'error-label', text: `${quoteSummary.Error}` }))
      return headerBox
    }

    headerBox.add_child(this._createStockInfo({ quoteSummary }))
    headerBox.add_child(this._createQuoteInfo({ quoteSummary }))

    return headerBox
  }

  // Name with a muted "SYMBOL · EXCHANGE" subtitle
  _createStockInfo ({ quoteSummary }) {
    const box = new St.BoxLayout({
      style_class: 'stock-information-box',
      x_expand: true,
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    box.add_child(new St.Label({ style_class: 'stock-full-name', text: quoteSummary.FullName }))

    box.add_child(new St.Label({
      style_class: 'stock-subtitle small-text',
      text: [quoteSummary.Symbol, quoteSummary.ExchangeName || Translations.UNKNOWN].join(' · '),
      opacity: 170
    }))

    return box
  }

  // Price (plus pre/post market price) with the colored day change underneath
  _createQuoteInfo ({ quoteSummary }) {
    const box = new St.BoxLayout({
      style_class: 'quote-information-box',
      x_expand: false,
      x_align: Clutter.ActorAlign.END,
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    const priceRow = new St.BoxLayout({ x_align: Clutter.ActorAlign.END })

    priceRow.add_child(new St.Label({
      style_class: `quote-label ${getStockColorStyleClass(quoteSummary.Change)}`,
      text: formatMoney(quoteSummary.Close, quoteSummary.CurrencySymbol)
    }))

    const extended = this._getExtendedSession({ quoteSummary })

    if (extended) {
      priceRow.add_child(new St.Label({ style_class: 'quote-separation', text: ' / ' }))
      priceRow.add_child(new St.Label({
        style_class: `quote-label ${extended.colorClass}`,
        text: formatMoney(extended.price, quoteSummary.CurrencySymbol)
      }))
      priceRow.add_child(new St.Label({ style_class: 'quote-market-tag', text: extended.tag, y_align: Clutter.ActorAlign.CENTER }))
    }

    box.add_child(priceRow)

    box.add_child(new St.Label({
      style_class: `quote-change ${getStockColorStyleClass(quoteSummary.Change)}`,
      x_align: Clutter.ActorAlign.END,
      text: `${formatChange(quoteSummary.Change, quoteSummary.CurrencySymbol)} (${formatPercent(quoteSummary.ChangePercent)})`
    }))

    return box
  }

  _getExtendedSession ({ quoteSummary }) {
    if (quoteSummary.MarketState === MARKET_STATES.PRE) {
      return {
        tag: 'PRE',
        price: quoteSummary.PreMarketPrice,
        change: quoteSummary.PreMarketChange,
        changePercent: quoteSummary.PreMarketChangePercent,
        timestamp: quoteSummary.PreMarketTimestamp,
        colorClass: getStockColorStyleClass(quoteSummary.PreMarketChange)
      }
    }

    if (quoteSummary.MarketState === MARKET_STATES.POST) {
      return {
        tag: 'POST',
        price: quoteSummary.PostMarketPrice,
        change: quoteSummary.PostMarketChange,
        changePercent: quoteSummary.PostMarketChangePercent,
        timestamp: quoteSummary.PostMarketTimestamp,
        colorClass: getStockColorStyleClass(quoteSummary.PostMarketChange)
      }
    }

    return null
  }

  // 3 columns: Open/High/Low, Prev. close/Close/Volume
  _createFiguresGrid ({ quoteSummary }) {
    const currency = quoteSummary.CurrencySymbol
    const volume = fallbackIfNaN(quoteSummary.Volume)

    const rows = [
      [
        [Translations.STOCKS.OPEN, formatMoney(quoteSummary.Open, currency)],
        [Translations.STOCKS.HIGH, formatMoney(quoteSummary.High, currency)],
        [Translations.STOCKS.LOW, formatMoney(quoteSummary.Low, currency)]
      ],
      [
        [Translations.STOCKS.PREVIOUS_CLOSE, formatMoney(quoteSummary.PreviousClose, currency)],
        [Translations.STOCKS.CLOSE, formatMoney(quoteSummary.Close, currency)],
        [Translations.STOCKS.VOLUME, typeof volume === 'number' ? volume.toLocaleString() : volume]
      ]
    ]

    // one homogeneous grid so both rows share the same column positions
    const layout = new Clutter.GridLayout({ column_homogeneous: true, column_spacing: 10, row_spacing: 8 })
    const grid = new St.Widget({ style_class: 'stock-figures', x_expand: true, layout_manager: layout })

    rows.forEach((row, rowIndex) => {
      row.forEach(([label, text], columnIndex) => {
        layout.attach(this._createFigure(label, text), columnIndex, rowIndex, 1, 1)
      })
    })

    return grid
  }

  _createFigure (label, text) {
    const figure = new St.BoxLayout({
      style_class: 'stock-figure',
      x_expand: true,
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    figure.add_child(new St.Label({ style_class: 'stock-figure-label small-text', text: label, opacity: 170 }))
    figure.add_child(new St.Label({ style_class: 'stock-figure-value', text }))

    return figure
  }

  // Pre/post market change (only when applicable) and the quote time
  _createFooter ({ quoteSummary }) {
    const footer = new St.BoxLayout({ style_class: 'stock-details-footer', x_expand: true })

    const extended = this._getExtendedSession({ quoteSummary })

    if (extended && !isNullOrUndefined(extended.change)) {
      const label = extended.tag === 'PRE' ? Translations.STOCKS.CHANGE_PRE_MARKET : Translations.STOCKS.CHANGE_POST_MARKET

      footer.add_child(new St.Label({ style_class: 'stock-figure-label small-text', text: label, opacity: 170 }))
      footer.add_child(new St.Label({
        style_class: `stock-footer-value small-text ${extended.colorClass}`,
        text: `${formatChange(extended.change, quoteSummary.CurrencySymbol)} (${formatPercent(extended.changePercent)})`
      }))
    }

    footer.add_child(new St.Widget({ x_expand: true }))

    footer.add_child(new St.Label({
      style_class: 'stock-footer-value small-text',
      text: formatDateTime(extended?.timestamp ?? quoteSummary.Timestamp),
      opacity: 170
    }))

    return footer
  }
})
