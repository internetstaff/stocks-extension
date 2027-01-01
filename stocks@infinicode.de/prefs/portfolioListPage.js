import Adw from 'gi://Adw'
import GObject from 'gi://GObject'

import { formatString } from '../lib/format.js'
import { Translations } from '../lib/translations.js'
import { SettingsHandler } from '../services/settings.js'

import { confirmRemoval } from './subcomponents/confirmRemoval.js'
import { createEditableList } from './subcomponents/editableList.js'
import { ListRow } from './subcomponents/listRow.js'
import { SettingsListModel } from './subcomponents/settingsListModel.js'
import { SymbolsListPage } from './symbolsListPage.js'

export class PortfolioListPage extends Adw.PreferencesPage {
  static {
    GObject.registerClass({ GTypeName: 'StockExtension-PortfolioListPage' }, this)

    this.install_action('portfolio.add', null, self => self._model.append())
    this.install_action('portfolio.remove', 's', (self, name, param) => self._confirmRemoval(param.unpack()))
  }

  constructor (settings) {
    super({
      title: Translations.SETTINGS.TITLE_PORTFOLIOS,
      icon_name: 'view-list-symbolic',
      name: 'PortfolioListPage'
    })

    this._settings = new SettingsHandler(settings)
    this._model = new SettingsListModel({
      settings: this._settings,
      load: () => this._settings.portfolios,
      save: portfolios => { this._settings.portfolios = portfolios },
      createDefault: count => ({ name: formatString(Translations.SETTINGS.DEFAULT_PORTFOLIO_NAME, count), symbols: [] })
    })

    const group = new Adw.PreferencesGroup({ title: Translations.SETTINGS.TITLE_PORTFOLIOS_LIST })
    group.add(createEditableList({
      model: this._model,
      createRow: item => new ListRow({ item, model: this._model, label: item.data.name || '-', removeAction: 'portfolio.remove' }),
      addAction: 'portfolio.add',
      addLabel: Translations.SETTINGS.ADD_PORTFOLIO,
      onRowActivated: row => this._openPortfolio(row.item.data)
    }))
    this.add(group)
  }

  // Called when the window is closed, possibly with an open sub-page
  disconnectSettings () {
    this._model.disconnectSettings()
    this._symbolsListPage?.disconnectSettings()
  }

  _openPortfolio (portfolio) {
    const symbolsListPage = new SymbolsListPage(portfolio, this._settings)
    this._symbolsListPage = symbolsListPage

    const toolbarView = new Adw.ToolbarView({ content: symbolsListPage })
    toolbarView.add_top_bar(new Adw.HeaderBar())

    const subPage = new Adw.NavigationPage({
      title: formatString(Translations.SETTINGS.TITLE_PORTFOLIO_SYMBOLS, portfolio.name || '-'),
      child: toolbarView
    })

    // Each opened sub-page owns its own model; release its settings handler once the sub-page is closed
    subPage.connect('hidden', () => symbolsListPage.disconnectSettings())

    const window = this.get_root()
    window.push_subpage(subPage)
    // otherwise the portfolio name is focused and selected, a stray key press would replace it
    window.set_focus(null)
  }

  _confirmRemoval (id) {
    const portfolio = this._model.find(id)

    if (!portfolio) {
      return
    }

    confirmRemoval(
      this,
      formatString(Translations.SETTINGS.REMOVE_CONFIRMATION_TEXT, portfolio.name),
      Translations.SETTINGS.REMOVE_PORTFOLIO_WARNING,
      () => {
        if (this._model.remove(id)) {
          this._settings.removeTransactions(id)
        }
      })
  }
}
