import Adw from 'gi://Adw'
import GObject from 'gi://GObject'

import { formatString } from '../lib/format.js'
import { FINANCE_PROVIDER } from '../lib/meta/generic.js'
import { otherPortfolios } from '../lib/portfolios.js'
import { Translations } from '../lib/translations.js'

import { confirmRemoval } from './subcomponents/confirmRemoval.js'
import { createEditableList } from './subcomponents/editableList.js'
import { SettingsListModel } from './subcomponents/settingsListModel.js'
import { SymbolRow } from './subcomponents/symbolRow.js'

export class SymbolsListPage extends Adw.PreferencesPage {
  static {
    GObject.registerClass({ GTypeName: 'StockExtension-SymbolsListPage' }, this)

    this.install_action('symbol.add', null, self => self._model.append())
    this.install_action('symbol.remove', 's', (self, name, param) => self._confirmRemoval(param.unpack()))
  }

  constructor (portfolio, settings) {
    super({
      title: Translations.SETTINGS.TITLE_SYMBOLS,
      icon_name: 'view-list-symbolic',
      name: 'SymbolsListPage'
    })

    this._portfolioId = portfolio.id
    this._settings = settings
    this._model = new SettingsListModel({
      settings,
      load: () => settings.symbolsByPortfolio(portfolio.id),
      save: symbols => settings.updatePortfolioById(portfolio.id, null, symbols),
      createDefault: () => ({ name: 'DJI', symbol: '^DJI', provider: FINANCE_PROVIDER.YAHOO, showInTicker: false })
    })

    const nameRow = new Adw.EntryRow({ title: Translations.SETTINGS.PORTFOLIO_NAME, text: portfolio.name || '' })
    nameRow.connect('changed', () => settings.updatePortfolioById(portfolio.id, nameRow.text))

    const group = new Adw.PreferencesGroup()
    group.add(nameRow)
    group.add(createEditableList({
      model: this._model,
      createRow: item => new SymbolRow({
        item,
        model: this._model,
        getOtherPortfolios: () => otherPortfolios(settings.portfolios, portfolio.id),
        // the list follows through the settings change
        onMove: (symbol, targetId) => settings.moveSymbolToPortfolio(symbol, portfolio.id, targetId)
      }),
      addAction: 'symbol.add',
      addLabel: Translations.SETTINGS.ADD_SYMBOL,
      onRowActivated: row => row.edit(),
      margin_top: 4,
      margin_end: 4
    }))
    this.add(group)
  }

  disconnectSettings () {
    this._model.disconnectSettings()
  }

  _confirmRemoval (id) {
    const item = this._model.find(id)

    if (!item) {
      return
    }

    confirmRemoval(
      this,
      formatString(Translations.SETTINGS.REMOVE_CONFIRMATION_TEXT, item.name || item.symbol),
      Translations.SETTINGS.REMOVE_SYMBOL_WARNING,
      () => this._removeSymbol(id))
  }

  _removeSymbol (id) {
    const removed = this._model.remove(id)

    // keep transactions if the same symbol is still listed in this portfolio
    if (removed && !this._settings.symbolsByPortfolio(this._portfolioId).some(item => item.symbol === removed.symbol)) {
      this._settings.removeTransactions(this._portfolioId, removed.symbol)
    }
  }
}
