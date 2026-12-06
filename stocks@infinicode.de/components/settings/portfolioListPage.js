import Adw from 'gi://Adw'
import GObject from 'gi://GObject'
import Gio from 'gi://Gio'
import Gtk from 'gi://Gtk'

import { Translations } from '../../helpers/translations.js'

import { confirmRemoval } from './subcomponents/confirmRemoval.js'
import { NewItemModel } from './subcomponents/newItemModel.js'
import { NewPortfolioRow } from './subcomponents/newPortfolioRow.js'
import { PortfolioModelList } from './subcomponents/portfolioModelList.js'
import { PortfolioRow } from './subcomponents/portfolioRow.js'

import { SymbolsListPage } from './symbolsListPage.js'
import { SubPage } from './subcomponents/subPage.js'

export const PortfolioListPage = GObject.registerClass({
      GTypeName: 'StockExtension-PortfolioListPage',
    },
    class PortfoliosListPreferencePage extends Adw.PreferencesPage {
      _init (settings) {
        super._init({
          title: Translations.SETTINGS.TITLE_PORTFOLIOS,
          icon_name: 'view-list-symbolic',
          name: 'PortfolioListPage'
        })

        const preferenceGroup = new PortfolioListPreferenceGroup(settings)
        this.add(preferenceGroup)
        this._preferenceGroup = preferenceGroup
      }

      disconnectSettings () {
        this._preferenceGroup.disconnectSettings()
      }
    })

class PortfolioListPreferenceGroup extends Adw.PreferencesGroup {
  static {
    GObject.registerClass({ GTypeName: 'StockExtension-PortfolioPreferenceGroup' }, this)

    this.install_action('portfolio.add', null, self => self._portfolioModelList.append())
    this.install_action('portfolio.remove', 's', (self, name, param) => {
      const id = param.unpack()
      const item = self._portfolioModelList.find(id)

      if (!item) {
        return
      }

      confirmRemoval(
          self,
          Translations.SETTINGS.REMOVE_CONFIRMATION_TEXT.format(item.name),
          Translations.SETTINGS.REMOVE_PORTFOLIO_WARNING,
          () => self._portfolioModelList.remove(id))
    })
    this.install_action('portfolio.edit', '(ss)', (self, name, param) => {
      const data = param.deepUnpack()

      self._portfolioModelList.edit(...data)
    })
  }

  disconnectSettings () {
    this._portfolioModelList.disconnectSettings()
  }

  constructor (settings) {
    super({
      title: Translations.SETTINGS.TITLE_PORTFOLIOS_LIST,
    })

    this._settings = settings
    this._portfolioModelList = new PortfolioModelList(settings)

    const store = new Gio.ListStore({ item_type: Gio.ListModel })
    const listModel = new Gtk.FlattenListModel({ model: store })
    store.append(this._portfolioModelList)
    store.append(new NewItemModel())

    this._list = new Gtk.ListBox({
      selection_mode: Gtk.SelectionMode.NONE,
      css_classes: ['boxed-list'],
    })

    this._list.connect('row-activated', (l, row) => {
      const window = this.get_root()

      const symbolsListPage = new SymbolsListPage(row.item, this._settings)
      const subPage = new SubPage(Translations.SETTINGS.TITLE_PORTFOLIO_SYMBOLS.format(row.item.name || '-'), symbolsListPage)

      // Each opened sub-page owns its own model; release its settings handler once the sub-page
      // is closed (or the window is closed, which unmaps it as well).
      subPage.connect('unmap', () => symbolsListPage.disconnectSettings())

      window.present_subpage(subPage)
    })

    this.add(this._list)

    this._list.bind_model(listModel, item => {
      return !item.id
          ? new NewPortfolioRow()
          : new PortfolioRow(item, this._portfolioModelList)
    })
  }
}
