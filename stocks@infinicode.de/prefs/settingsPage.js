import Adw from 'gi://Adw'
import Gio from 'gi://Gio'
import GObject from 'gi://GObject'
import Gtk from 'gi://Gtk'

import {
  POSITION_IN_PANEL_KEY, STOCKS_REFRESH_INTERVAL, STOCKS_SHOW_OFF_MARKET_TICKER_PRICES, STOCKS_TICKER_DISPLAY_VARIATION,
  STOCKS_TICKER_INTERVAL, STOCKS_TICKER_STOCK_AMOUNT, STOCKS_USE_PROVIDER_INSTRUMENT_NAMES
} from '../lib/settingsData.js'
import { Translations } from '../lib/translations.js'

// The labels are listed in the order of the enum values in the settings schema
const createEnumRow = (settings, key, title, labels) => {
  const row = new Adw.ComboRow({ title, model: Gtk.StringList.new(labels), selected: settings.get_enum(key) })
  row.connect('notify::selected', () => settings.set_enum(key, row.selected))

  return row
}

const createNumberRow = (settings, key, title, lower, upper, pageIncrement = 1) => {
  const row = new Adw.SpinRow({
    title,
    adjustment: new Gtk.Adjustment({ lower, upper, step_increment: 1, page_increment: pageIncrement }),
    numeric: true
  })
  settings.bind(key, row, 'value', Gio.SettingsBindFlags.DEFAULT)

  return row
}

const createSwitchRow = (settings, key, title) => {
  const row = new Adw.SwitchRow({ title })
  settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT)

  return row
}

export const SettingsPage = GObject.registerClass({
  GTypeName: 'StockExtension-SettingsPage',
},
class StockListPreferencePage extends Adw.PreferencesPage {
  _init (settings) {
    super._init({
      title: Translations.SETTINGS.TITLE_SETTINGS,
      icon_name: 'view-list-symbolic',
      name: 'SettingsPage'
    })

    const group = new Adw.PreferencesGroup({ title: Translations.SETTINGS.TITLE_GENERAL })

    group.add(createEnumRow(settings, POSITION_IN_PANEL_KEY, Translations.SETTINGS.POSITION_IN_PANEL, [
      Translations.SETTINGS.POSITION_IN_PANEL_LEFT,
      Translations.SETTINGS.POSITION_IN_PANEL_CENTER,
      Translations.SETTINGS.POSITION_IN_PANEL_RIGHT
    ]))

    group.add(createEnumRow(settings, STOCKS_TICKER_DISPLAY_VARIATION, Translations.SETTINGS.TICKER_DISPLAY_VARIATION.TITLE, [
      Translations.SETTINGS.TICKER_DISPLAY_VARIATION.COMPACT,
      Translations.SETTINGS.TICKER_DISPLAY_VARIATION.REGULAR,
      Translations.SETTINGS.TICKER_DISPLAY_VARIATION.TREMENDOUS,
      Translations.SETTINGS.TICKER_DISPLAY_VARIATION.MINIMAL
    ]))

    group.add(createNumberRow(settings, STOCKS_TICKER_STOCK_AMOUNT, Translations.SETTINGS.TICKER_STOCK_AMOUNT_LABEL, 0, 15))
    group.add(createNumberRow(settings, STOCKS_TICKER_INTERVAL, Translations.SETTINGS.TICKER_INTERVAL_LABEL, 0, 600))
    // in minutes, at least 5 to avoid hammering the provider
    group.add(createNumberRow(settings, STOCKS_REFRESH_INTERVAL, Translations.SETTINGS.REFRESH_INTERVAL_LABEL, 5, 1440, 5))

    group.add(createSwitchRow(settings, STOCKS_SHOW_OFF_MARKET_TICKER_PRICES, Translations.SETTINGS.SHOW_TICKER_OFF_MARKET_PRICES_LABEL))
    group.add(createSwitchRow(settings, STOCKS_USE_PROVIDER_INSTRUMENT_NAMES, Translations.SETTINGS.USE_NAMES_FROM_PROVIDER_LABEL))

    this.add(group)
  }
})
