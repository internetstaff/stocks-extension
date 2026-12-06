import Adw from 'gi://Adw'
import GObject from 'gi://GObject'
import Gio from 'gi://Gio'
import Gtk from 'gi://Gtk'

import { Translations } from '../../helpers/translations.js'
import { SettingsHandler } from '../../helpers/settings.js'

import { confirmRemoval } from './subcomponents/confirmRemoval.js'
import { NewItemModel } from './subcomponents/newItemModel.js'
import { NewSymbolRow } from './subcomponents/newSymbolRow.js'
import { SymbolModelList } from './subcomponents/symbolModelList.js'
import { SymbolRow } from './subcomponents/symbolRow.js'

export const SymbolsListPage = GObject.registerClass({
      GTypeName: 'StockExtension-SymbolsListPage',
    },
    class SymbolsListPreferencePage extends Adw.PreferencesPage {
      _init (portfolioItem, settings) {
        super._init({
          title: Translations.SETTINGS.TITLE_SYMBOLS,
          icon_name: 'view-list-symbolic',
          name: 'SymbolsListPage'
        })

        const preferenceGroup = new SymbolListPreferenceGroup(portfolioItem, settings)
        this.add(preferenceGroup)
        this._preferenceGroup = preferenceGroup
      }

      disconnectSettings () {
        this._preferenceGroup.disconnectSettings()
      }
    })

class SymbolListPreferenceGroup extends Adw.PreferencesGroup {
  static {
    GObject.registerClass({ GTypeName: 'StockExtension-SymbolListPreferenceGroup' }, this)

    this.install_action('symbol.add', null, self => self._symbolModelList.append())
    this.install_action('symbol.remove', 's', (self, name, param) => {
      const id = param.unpack()
      const item = self._symbolModelList.find(id)

      if (!item) {
        return
      }

      confirmRemoval(
          self,
          Translations.SETTINGS.REMOVE_CONFIRMATION_TEXT.format(item.name || item.symbol),
          Translations.SETTINGS.REMOVE_SYMBOL_WARNING,
          () => self._symbolModelList.remove(id))
    })
    this.install_action('symbol.edit', '(ss)', (self, name, param) => {
      const data = param.deepUnpack()

      self._symbolModelList.edit(...data)
    })
  }

  disconnectSettings () {
    this._symbolModelList.disconnectSettings()
  }

  constructor (portfolioItem, settings) {
    super()

    this._settings = new SettingsHandler(settings)

    this._symbolModelList = new SymbolModelList(portfolioItem.id, settings)

    const store = new Gio.ListStore({ item_type: Gio.ListModel })
    const listModel = new Gtk.FlattenListModel({ model: store })
    store.append(this._symbolModelList)
    store.append(new NewItemModel())

    const listNameEntryRow = new Adw.EntryRow({
      title: Translations.SETTINGS.PORTFOLIO_NAME,
      text: portfolioItem.name
    })

    listNameEntryRow.connect('changed', () => {
      this._settings.updatePortfolioById(portfolioItem.id, listNameEntryRow.get_text())
    })

    this.add(listNameEntryRow)

    this._list = new Gtk.ListBox({
      margin_top: 4,
      margin_end: 4,
      selection_mode: Gtk.SelectionMode.NONE,
      css_classes: ['boxed-list'],
    })
    this._list.connect('row-activated', (l, row) => row.edit())
    this.add(this._list)

    this._list.bind_model(listModel, item => {
      return !item.id
          ? new NewSymbolRow()
          : new SymbolRow(item, this._symbolModelList)
    })
  }
}
