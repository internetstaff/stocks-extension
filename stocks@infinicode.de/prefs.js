import { ExtensionPreferences, gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js'

import { initTranslations } from './lib/translations.js'

import { AboutPage } from './prefs/aboutPage.js'
import { PortfolioListPage } from './prefs/portfolioListPage.js'
import { SettingsPage } from './prefs/settingsPage.js'

export default class StocksExtensionPreferences extends ExtensionPreferences {
  fillPreferencesWindow (window) {
    initTranslations(_)

    const settings = this.getSettings()

    const portfolioListPage = new PortfolioListPage(settings)
    window.add(portfolioListPage)

    window.connect('close-request', () => {
      portfolioListPage.disconnectSettings()
      return false
    })

    const settingsPage = new SettingsPage(settings)
    window.add(settingsPage)

    const aboutPage = new AboutPage(this.path, this.metadata)
    window.add(aboutPage)

    window.set_search_enabled(true)
  }
}
