import GObject from 'gi://GObject'
import Gio from 'gi://Gio'


import { StockItem } from './stockItem.js'

import { SettingsHandler, STOCKS_SYMBOL_PAIRS, } from '../../services/settings.js'

import { appendItem, findById, findIndexById, moveItem, otherPortfolios, removeItem } from '../../lib/portfolios.js'
import { FINANCE_PROVIDER } from '../../lib/meta/generic.js'

const SETTING_KEYS_TO_REFRESH = [
  STOCKS_SYMBOL_PAIRS
]

export const SymbolModelList = GObject.registerClass({
  GTypeName: 'StockExtension-SymbolModelList',
}, class SymbolModelList extends GObject.Object {
  static [GObject.interfaces] = [Gio.ListModel]

  #items = []
  #changedId

  constructor (portfolioId, settings) {
    super()

    this._portfolioId = portfolioId
    this._settings = new SettingsHandler(settings)
    this.#items = this.convert_items()

    this.#changedId =
      this._settings.connect('changed', (value, key) => {
        if (!SETTING_KEYS_TO_REFRESH.includes(key)) {
          return
        }

        const removed = this.#items.length

        this.#items = this.convert_items()

        this.items_changed(0, removed, this.#items.length)
      })
  }

  disconnectSettings () {
    if (this.#changedId) {
      this._settings.disconnect(this.#changedId)
      this.#changedId = null
    }
  }

  convert_items () {
    return this._settings.symbolsByPortfolio(this._portfolioId).map(item => {
      const stockItem = new StockItem()

      stockItem.id = item.id || Gio.dbus_generate_guid()
      stockItem.name = item.name
      stockItem.symbol = item.symbol
      stockItem.provider = item.provider
      stockItem.showInTicker = item.showInTicker

      return stockItem
    })
  }

  append () {
    const newStockItem = new StockItem()

    newStockItem.id = Gio.dbus_generate_guid()
    newStockItem.name = 'DJI'
    newStockItem.symbol = '^DJI'
    newStockItem.provider = FINANCE_PROVIDER.YAHOO
    newStockItem.showInTicker = false

    this.#items = appendItem(this.#items, newStockItem)

    // https://gitlab.gnome.org/GNOME/gnome-shell-extensions/-/issues/390
    // this does not cause scroll to top / whole list refresh
    this.items_changed(this.#items.length - 1, 0, 1)

    this.save_items()
  }

  find (id) {
    return findById(this.#items, id)
  }

  remove (id) {
    const pos = findIndexById(this.#items, id)

    if (pos === -1) {
      return
    }

    const removedItem = this.#items[pos]
    this.#items = removeItem(this.#items, id)

    // https://gitlab.gnome.org/GNOME/gnome-shell-extensions/-/issues/390
    // this does cause scroll to top / whole list refresh
    this.items_changed(pos, 1, 0)

    this.save_items()

    // keep transactions if the same symbol is still listed in this portfolio
    if (!this.#items.some(item => item.symbol === removedItem.symbol)) {
      this.remove_transactions(removedItem.symbol)
    }
  }

  otherPortfolios () {
    return otherPortfolios(this._settings.portfolios, this._portfolioId)
  }

  // moves the symbol and its transactions to another portfolio
  moveToPortfolio (id, targetPortfolioId) {
    const pos = findIndexById(this.#items, id)

    if (pos === -1) {
      return
    }

    // make sure pending list changes are persisted before the settings handler reads them
    this.save_items()

    if (!this._settings.moveSymbolToPortfolio(this.#items[pos].symbol, this._portfolioId, targetPortfolioId)) {
      return
    }

    this.#items.splice(pos, 1)
    this.items_changed(pos, 1, 0)
  }

  remove_transactions (symbol) {
    const transactions = this._settings.transactions
    const byPortfolio = transactions[this._portfolioId]

    if (!byPortfolio || !(symbol in byPortfolio)) {
      return
    }

    delete byPortfolio[symbol]
    this._settings.transactions = transactions
  }

  edit (id, name, symbol, showInTicker, provider) {
    const pos = findIndexById(this.#items, id)

    if (pos === -1) {
      return
    }

    const [modifiedItem] = this.#items.splice(pos, 1)
    this.items_changed(pos, 1, 0)

    modifiedItem.name = name
    modifiedItem.symbol = symbol
    modifiedItem.showInTicker = showInTicker
    modifiedItem.provider = provider

    this.#items.splice(pos, 0, modifiedItem)

    this.items_changed(pos, 0, 1)

    this.save_items()
  }

  move (movingItemId, targetId) {
    const movingItemPos = findIndexById(this.#items, movingItemId)
    const targetPos = findIndexById(this.#items, targetId)

    if (movingItemPos < 0 || targetPos < 0) {
      return
    }

    this.#items = moveItem(this.#items, movingItemId, targetId)
    this.items_changed(movingItemPos, 1, 0)

    this.items_changed(targetPos, 0, 1)

    this.save_items()
  }

  save_items () {
    this._settings.updatePortfolioById(this._portfolioId, null, this.#items)
  }

  vfunc_get_item_type () {
    return StockItem
  }

  vfunc_get_n_items () {
    return this.#items.length
  }

  vfunc_get_item (pos) {
    return this.#items[pos]
  }
})
