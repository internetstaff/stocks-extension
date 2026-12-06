import GObject from 'gi://GObject'
import Gio from 'gi://Gio'

import { PortfolioItem } from './portfolioItem.js'

import { SettingsHandler, STOCKS_PORTFOLIOS } from '../../services/settings.js'
import { appendItem, findById, findIndexById, moveItem, removeItem } from '../../lib/portfolios.js'
import { Translations } from '../../lib/translations.js'
import { formatString } from '../../lib/format.js'

const SETTING_KEYS_TO_REFRESH = [
  STOCKS_PORTFOLIOS
]

export const PortfolioModelList = GObject.registerClass({
  GTypeName: 'StockExtension-PortfolioModelList',
}, class PortfolioModelList extends GObject.Object {
  static [GObject.interfaces] = [Gio.ListModel]

  #items = []
  #changedId

  constructor (settings) {
    super()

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
    return this._settings.portfolios.map(configItem => {
      const item = new PortfolioItem()

      item.id = configItem.id || Gio.dbus_generate_guid()
      item.name = configItem.name
      item.symbols = configItem.symbols

      return item
    })
  }

  append () {
    const name = formatString(Translations.SETTINGS.DEFAULT_PORTFOLIO_NAME, this.#items.length + 1)

    const newItem = new PortfolioItem()

    newItem.id = Gio.dbus_generate_guid()
    newItem.name = name

    this.#items = appendItem(this.#items, newItem)

    // https://gitlab.gnome.org/GNOME/gnome-shell-extensions/-/issues/390
    // this does not cause scroll to top / whole list refresh
    this.items_changed(this.#items.length - 1, 0, 1)

    this.save_items()
  }

  remove (id) {
    const pos = findIndexById(this.#items, id)

    if (pos === -1) {
      return
    }

    this.#items = removeItem(this.#items, id)

    // https://gitlab.gnome.org/GNOME/gnome-shell-extensions/-/issues/390
    // this does cause scroll to top / whole list refresh
    this.items_changed(pos, 1, 0)

    this.save_items()

    const transactions = this._settings.transactions

    if (id in transactions) {
      delete transactions[id]
      this._settings.transactions = transactions
    }
  }

  find (id) {
    return findById(this.#items, id)
  }

  edit (id) {
    const pos = findIndexById(this.#items, id)

    if (pos === -1) {
      return
    }

    const [modifiedItem] = this.#items.splice(pos, 1)
    this.items_changed(pos, 1, 0)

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
    this._settings.portfolios = this.#items
  }

  vfunc_get_item_type () {
    return PortfolioItem
  }

  vfunc_get_n_items () {
    return this.#items.length
  }

  vfunc_get_item (pos) {
    return this.#items[pos]
  }
})
