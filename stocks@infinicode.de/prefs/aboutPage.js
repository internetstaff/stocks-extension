import Adw from 'gi://Adw'
import GObject from 'gi://GObject'
import GLib from 'gi://GLib'
import Gtk from 'gi://Gtk'

import * as Config from 'resource:///org/gnome/Shell/Extensions/js/misc/config.js'

import { Translations } from '../lib/translations.js'

const GNU_SOFTWARE = '<span size="small">' +
    'This program comes with absolutely no warranty.\n' +
    'See the <a href="https://www.gnu.org/licenses/gpl-3.0.html">' +
    'GNU General Public License, version 3 or later</a> for details.' +
    '</span>'

const getOsInfo = () => {
  const versionId = GLib.get_os_info('VERSION_ID')
  const buildId = GLib.get_os_info('BUILD_ID')

  return [
    GLib.get_os_info('PRETTY_NAME') || GLib.get_os_info('NAME'),
    versionId && `Version ID: ${versionId}`,
    buildId && `Build ID: ${buildId}`
  ].filter(item => item).join('; ')
}

const createInfoRow = (title, value) => {
  const row = new Adw.ActionRow({ title })
  row.add_suffix(new Gtk.Label({ label: String(value), wrap: true }))

  return row
}

export const AboutPage = GObject.registerClass({
  GTypeName: 'StockExtension-AboutPage',
},
class AboutPagePreferencesPage extends Adw.PreferencesPage {
  _init (metadata) {
    super._init({
      title: Translations.SETTINGS.TITLE_ABOUT,
      icon_name: 'help-about-symbolic',
      name: 'AboutPage'
    })

    const headerBox = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL })
    headerBox.append(new Gtk.Label({
      label: `<span size="larger"><b>${Translations.EXTENSION.NAME}</b></span>`,
      use_markup: true
    }))
    headerBox.append(new Gtk.Label({
      label: Translations.EXTENSION.DESCRIPTION,
      wrap: true,
      justify: Gtk.Justification.CENTER,
      max_width_chars: 60
    }))

    const infoRows = [
      [Translations.MISC.EXTENSION_VERSION, metadata.version ?? 'unknown'],
      [Translations.MISC.GIT_COMMIT, metadata.commit],
      [Translations.MISC.GNOME_VERSION, Config.PACKAGE_VERSION],
      [Translations.MISC.OS, getOsInfo()],
      [Translations.MISC.SESSION_TYPE, GLib.getenv('XDG_SESSION_TYPE')]
    ].filter(([, value]) => value).map(([title, value]) => createInfoRow(title, value))

    const licenseLabel = new Gtk.Label({
      label: GNU_SOFTWARE,
      use_markup: true,
      justify: Gtk.Justification.CENTER,
      // keeps the license at the bottom of the page
      vexpand: true,
      valign: Gtk.Align.END
    })

    for (const children of [[headerBox], infoRows, [licenseLabel]]) {
      const group = new Adw.PreferencesGroup()
      children.forEach(child => group.add(child))
      this.add(group)
    }
  }
})
