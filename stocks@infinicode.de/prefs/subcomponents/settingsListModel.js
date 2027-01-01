import Gio from 'gi://Gio'
import GObject from 'gi://GObject'

import { appendItem, editItem, findById, moveItem, removeItem } from '../../lib/portfolios.js'
import { STOCKS_PORTFOLIOS } from '../../lib/settingsData.js'

// Wraps a stored portfolio or symbol (a plain object), as list models can only hold GObjects
export const ListItem = GObject.registerClass({
  GTypeName: 'StockExtension-ListItem',
}, class ListItem extends GObject.Object {
  constructor (data) {
    super()
    this.data = data
  }

  get id () {
    return this.data.id
  }
})

const isSame = (item, data) => JSON.stringify(item.data) === JSON.stringify(data)

// A list stored in the portfolios setting: the portfolios themselves or the symbols of one of them.
// load returns the stored objects, save stores them, createDefault(count) returns the data of a new item.
export const SettingsListModel = GObject.registerClass({
  GTypeName: 'StockExtension-SettingsListModel',
}, class SettingsListModel extends GObject.Object {
  static [GObject.interfaces] = [Gio.ListModel]

  #items = []
  #changedId

  constructor ({ settings, load, save, createDefault }) {
    super()

    this._settings = settings
    this._load = load
    this._save = save
    this._createDefault = createDefault

    this._reload()

    this.#changedId = settings.connect('changed', (_, key) => {
      if (key === STOCKS_PORTFOLIOS) {
        this._reload()
      }
    })
  }

  disconnectSettings () {
    if (this.#changedId) {
      this._settings.disconnect(this.#changedId)
      this.#changedId = null
    }
  }

  find (id) {
    return findById(this._objects, id)
  }

  append () {
    this._update(appendItem(this._objects, { id: Gio.dbus_generate_guid(), ...this._createDefault(this.#items.length + 1) }))
  }

  edit (id, changes) {
    this._update(editItem(this._objects, id, changes))
  }

  move (movingId, targetId) {
    const objects = this._objects
    const moved = moveItem(objects, movingId, targetId)

    if (moved === objects || movingId === targetId) {
      return
    }

    // in two steps, so that the rows in between stay as they are (one may be in the middle of an edit)
    this._show(removeItem(objects, movingId))
    this._show(moved)
    this._save(moved)
  }

  // Returns the removed data, or null if there is no such item
  remove (id) {
    const removed = this.find(id) ?? null
    this._update(removeItem(this._objects, id))

    return removed
  }

  get _objects () {
    return this.#items.map(item => item.data)
  }

  _reload () {
    const known = [...this.#items]

    this._show(this._load().map(data => {
      if (data.id) {
        return data
      }

      // Default and migrated symbols are stored without an id. Keep the one given earlier, so that the row stays.
      const index = known.findIndex(item => isSame(item, { ...data, id: item.id }))
      const [item] = index === -1 ? [] : known.splice(index, 1)

      return { ...data, id: item?.id ?? Gio.dbus_generate_guid() }
    }))
  }

  // Shows the new list first, so that the change signal caused by saving finds nothing left to update
  _update (objects) {
    if (this._show(objects)) {
      this._save(objects)
    }
  }

  // Replaces only the rows between the first and the last difference, a full reset would scroll to the top.
  // Returns whether there was any.
  _show (objects) {
    const old = this.#items
    const shorter = Math.min(old.length, objects.length)

    let start = 0
    while (start < shorter && isSame(old[start], objects[start])) {
      start++
    }

    let end = 0
    while (end < shorter - start && isSame(old[old.length - 1 - end], objects[objects.length - 1 - end])) {
      end++
    }

    const removed = old.length - start - end
    const added = objects.slice(start, objects.length - end).map(data => new ListItem(data))

    if (!removed && !added.length) {
      return false
    }

    this.#items = [...old.slice(0, start), ...added, ...old.slice(old.length - end)]
    this.items_changed(start, removed, added.length)

    return true
  }

  vfunc_get_item_type () {
    return ListItem
  }

  vfunc_get_n_items () {
    return this.#items.length
  }

  vfunc_get_item (pos) {
    return this.#items[pos] ?? null
  }
})
