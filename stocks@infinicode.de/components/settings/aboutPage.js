import Adw from 'gi://Adw'
import GObject from 'gi://GObject'
import GLib from 'gi://GLib'
import Gtk from 'gi://Gtk'

import * as Config from 'resource:///org/gnome/Shell/Extensions/js/misc/config.js';


import { Translations } from '../../helpers/translations.js'

export const AboutPage = GObject.registerClass({
      GTypeName: 'StockExtension-AboutPage',
    },
    class AboutPagePreferencesPage extends Adw.PreferencesPage {
      _init (extensionPath, metadata) {
        super._init({
          title: Translations.SETTINGS.TITLE_ABOUT,
          icon_name: 'help-about-symbolic',
          name: 'AboutPage'
        })

        //Logo and project description-------------------------------------
        const headerPreferencesGroup = new Adw.PreferencesGroup()

        const extensionHeaderBox = new Gtk.Box({
          orientation: Gtk.Orientation.VERTICAL,
          hexpand: false,
          vexpand: false
        })

        const extensionTaskbarLabel = new Gtk.Label({
          label: `<span size="larger"><b>${Translations.EXTENSION.NAME}</b></span>`,
          use_markup: true,
          vexpand: true,
          valign: Gtk.Align.FILL
        })

        const projectDescriptionLabel = new Gtk.Label({
          label: Translations.EXTENSION.DESCRIPTION,
          hexpand: false,
          vexpand: false,
          wrap: true,
          justify: Gtk.Justification.CENTER,
          max_width_chars: 60
        })
        extensionHeaderBox.append(extensionTaskbarLabel)
        extensionHeaderBox.append(projectDescriptionLabel)
        headerPreferencesGroup.add(extensionHeaderBox)

        this.add(headerPreferencesGroup)
        //-----------------------------------------------------------------------

        //Extension/OS Info Group------------------------------------------------
        const extensionInfoGroup = new Adw.PreferencesGroup()
        const extensionTaskbarVersionRow = new Adw.ActionRow({
          title: Translations.MISC.EXTENSION_VERSION,
        })
        let releaseVersion
        if (metadata?.version) {
          releaseVersion = metadata.version
        } else {
          releaseVersion = 'unknown'
        }
        extensionTaskbarVersionRow.add_suffix(new Gtk.Label({
          label: releaseVersion + ''
        }))
        extensionInfoGroup.add(extensionTaskbarVersionRow)

        const commitRow = new Adw.ActionRow({
          title: Translations.MISC.GIT_COMMIT
        })
        let commitVersion
        if (metadata?.commit) {
          commitVersion = metadata?.commit
        }
        commitRow.add_suffix(new Gtk.Label({
          label: commitVersion ? commitVersion : '',
        }))
        if (commitVersion) {
          extensionInfoGroup.add(commitRow)
        }

        const gnomeVersionRow = new Adw.ActionRow({
          title: Translations.MISC.GNOME_VERSION,
        })
        gnomeVersionRow.add_suffix(new Gtk.Label({
          label: Config.PACKAGE_VERSION + '',
        }))
        extensionInfoGroup.add(gnomeVersionRow)

        const osRow = new Adw.ActionRow({
          title: Translations.MISC.OS,
        })
        let osInfoText
        const name = GLib.get_os_info('NAME')
        const prettyName = GLib.get_os_info('PRETTY_NAME')
        if (prettyName) {
          osInfoText = prettyName
        } else {
          osInfoText = name
        }
        const versionID = GLib.get_os_info('VERSION_ID')
        if (versionID) {
          osInfoText += '; Version ID: ' + versionID
        }
        const buildID = GLib.get_os_info('BUILD_ID')
        if (buildID) {
          osInfoText += '; ' + 'Build ID: ' + buildID
        }
        osRow.add_suffix(new Gtk.Label({
          label: osInfoText,
          single_line_mode: false,
          wrap: true,
        }))
        extensionInfoGroup.add(osRow)

        const sessionTypeRow = new Adw.ActionRow({
          title: Translations.MISC.SESSION_TYPE,
        })

        const windowingLabel = GLib.getenv("XDG_SESSION_TYPE");

        sessionTypeRow.add_suffix(new Gtk.Label({
          label: windowingLabel,
        }))
        extensionInfoGroup.add(sessionTypeRow)

        this.add(extensionInfoGroup)
        //-----------------------------------------------------------------------

        const gnuSoftwareGroup = new Adw.PreferencesGroup()
        const gnuSofwareLabel = new Gtk.Label({
          label: GNU_SOFTWARE,
          use_markup: true,
          justify: Gtk.Justification.CENTER
        })
        const gnuSofwareLabelBox = new Gtk.Box({
          orientation: Gtk.Orientation.VERTICAL,
          valign: Gtk.Align.END,
          vexpand: true,
        })
        gnuSofwareLabelBox.append(gnuSofwareLabel)
        gnuSoftwareGroup.add(gnuSofwareLabelBox)
        this.add(gnuSoftwareGroup)
      }
    })

const GNU_SOFTWARE = '<span size="small">' +
    'This program comes with absolutely no warranty.\n' +
    'See the <a href="https://www.gnu.org/licenses/gpl-3.0.html">' +
    'GNU General Public License, version 3 or later</a> for details.' +
    '</span>';
