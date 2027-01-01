import Adw from 'gi://Adw'
import Gio from 'gi://Gio'
import GObject from 'gi://GObject'
import Gtk from 'gi://Gtk'

import { ListItem } from './settingsListModel.js'

const createAddRow = (actionName, accessibleLabel) => {
  const row = new Adw.PreferencesRow({
    action_name: actionName,
    child: new Gtk.Image({
      icon_name: 'list-add-symbolic',
      pixel_size: 16,
      margin_top: 12,
      margin_bottom: 12,
      margin_start: 12,
      margin_end: 12,
    }),
  })
  row.update_property([Gtk.AccessibleProperty.LABEL], [accessibleLabel])

  return row
}

// Shows a SettingsListModel, followed by a row to add an item
export const createEditableList = ({ model, createRow, addAction, addLabel, onRowActivated, ...props }) => {
  // a second list with a single placeholder item stands for the add row
  const addRowStore = new Gio.ListStore({ item_type: GObject.Object })
  addRowStore.append(new GObject.Object())

  const store = new Gio.ListStore({ item_type: Gio.ListModel })
  store.append(model)
  store.append(addRowStore)

  const list = new Gtk.ListBox({
    selection_mode: Gtk.SelectionMode.NONE,
    css_classes: ['boxed-list'],
    ...props
  })
  list.connect('row-activated', (_, row) => onRowActivated(row))
  list.bind_model(new Gtk.FlattenListModel({ model: store }),
    item => item instanceof ListItem ? createRow(item) : createAddRow(addAction, addLabel))

  return list
}
