import Clutter from 'gi://Clutter'
import GObject from 'gi://GObject'
import St from 'gi://St'
import { boxOrientation } from '../compat.js'

import { formatChange, formatMoney, formatPercent, getStockColorStyleClass, isNullOrUndefined } from '../../lib/data.js'
import { Translations } from '../../lib/translations.js'
import { formatString } from '../../lib/format.js'

const FOOTER_COLUMNS = 2

// Reads left to right: what was paid (cost), what it is worth now (value), what was made (gain).
// Secondary figures (today, realized, alltime) follow underneath.
export const TransactionFigures = GObject.registerClass({
  GTypeName: 'StockExtension_TransactionFigures'
}, class TransactionFigures extends St.BoxLayout {
  _init ({ currencySymbol, cost, value, gain, gainPercent, annualizedPercent, secondary = [] }) {
    super._init({
      style_class: 'transaction-figures',
      x_expand: true,
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    this._currencySymbol = currencySymbol

    const columns = new St.BoxLayout({ style_class: 'transaction-figures-columns', x_expand: true })

    columns.add_child(this._createColumn({
      label: Translations.STOCKS.COST,
      text: formatMoney(cost, currencySymbol)
    }))

    if (!isNullOrUndefined(value)) {
      columns.add_child(this._createColumn({
        label: Translations.STOCKS.VALUE,
        text: formatMoney(value, currencySymbol)
      }))
    }

    if (!isNullOrUndefined(gain)) {
      const sublines = [formatPercent(gainPercent)]

      if (!isNullOrUndefined(annualizedPercent)) {
        sublines.push(formatString(Translations.TRANSACTIONS.PER_YEAR, formatPercent(annualizedPercent)))
      }

      columns.add_child(this._createColumn({
        label: Translations.STOCKS.GAIN,
        text: formatChange(gain, currencySymbol),
        subText: sublines.join(' · '),
        colorClass: getStockColorStyleClass(gain),
        emphasized: true
      }))
    }

    this.add_child(columns)

    const visibleSecondary = secondary.filter(item => !isNullOrUndefined(item.change))

    if (visibleSecondary.length) {
      this.add_child(this._createFooter(visibleSecondary))
    }
  }

  _createColumn ({ label, text, subText, colorClass = '', emphasized = false }) {
    const column = new St.BoxLayout({
      style_class: 'transaction-figure',
      x_expand: true,
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    column.add_child(new St.Label({ style_class: 'transaction-figure-label small-text', text: label, opacity: 170 }))

    column.add_child(new St.Label({
      style_class: `transaction-figure-value ${emphasized ? 'fwb' : ''} ${colorClass}`,
      text
    }))

    if (subText) {
      column.add_child(new St.Label({ style_class: `transaction-figure-subtext small-text ${colorClass}`, text: subText }))
    }

    return column
  }

  _createFooter (items) {
    const layout = new Clutter.GridLayout()
    const footer = new St.Widget({ style_class: 'transaction-figures-footer', x_expand: true, layout_manager: layout })

    items.forEach(({ label, change, percent }, index) => {
      const item = new St.BoxLayout({ style_class: 'transaction-footer-item', x_expand: true })
      const colorClass = getStockColorStyleClass(change)

      item.add_child(new St.Label({ style_class: 'transaction-figure-label small-text', text: label, opacity: 170 }))
      item.add_child(new St.Label({
        style_class: `transaction-footer-value small-text ${colorClass}`,
        text: `${formatChange(change, this._currencySymbol)} (${formatPercent(percent)})`
      }))

      layout.attach(item, index % FOOTER_COLUMNS, Math.floor(index / FOOTER_COLUMNS), 1, 1)
    })

    return footer
  }
})
