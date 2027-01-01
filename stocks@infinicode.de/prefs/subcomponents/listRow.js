import Adw from 'gi://Adw'
import GObject from 'gi://GObject'
import Gdk from 'gi://Gdk'
import GLib from 'gi://GLib'
import Gtk from 'gi://Gtk'
import Pango from 'gi://Pango'

export const createRowBox = () => new Gtk.Box({
  orientation: Gtk.Orientation.HORIZONTAL,
  spacing: 4,
  margin_top: 4,
  margin_bottom: 4,
  margin_start: 8,
  margin_end: 8,
})

// A row of a SettingsListModel: label, buttons and reordering by drag and drop
export const ListRow = GObject.registerClass({
  GTypeName: 'StockExtension-ListRow',
}, class ListRow extends Adw.PreferencesRow {
  // extraButtons are shown in front of the remove button
  constructor ({ item, model, label, removeAction, extraButtons = [] }) {
    super()

    this.item = item
    this._model = model

    this._initDragAndDrop()

    const viewBox = createRowBox()
    viewBox.append(new Gtk.Label({
      label,
      hexpand: true,
      xalign: 0,
      max_width_chars: 25,
      ellipsize: Pango.EllipsizeMode.END,
    }))
    extraButtons.forEach(button => viewBox.append(button))
    viewBox.append(new Gtk.Button({
      action_name: removeAction,
      action_target: new GLib.Variant('s', item.id),
      icon_name: 'edit-delete-symbolic',
      has_frame: false,
    }))

    this.child = viewBox
  }

  _initDragAndDrop () {
    const dragSource = new Gtk.DragSource({ actions: Gdk.DragAction.MOVE })
    dragSource.connect('prepare', () => Gdk.ContentProvider.new_for_value(this))
    this.add_controller(dragSource)

    const dropTarget = new Gtk.DropTarget({ actions: Gdk.DragAction.MOVE })
    dropTarget.set_gtypes([this.constructor.$gtype])
    dropTarget.connect('drop', (target, row) => this._model.move(row.item.id, this.item.id))
    this.add_controller(dropTarget)
  }
})
