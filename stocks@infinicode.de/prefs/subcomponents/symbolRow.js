import GObject from 'gi://GObject'
import Gtk from 'gi://Gtk'

import { FINANCE_PROVIDER } from '../../lib/meta/generic.js'
import { Translations } from '../../lib/translations.js'

import { ListRow, createRowBox } from './listRow.js'

// Popover listing the other portfolios; picking one moves the symbol and its transactions there
const createMoveButton = (getOtherPortfolios, onMove) => {
  const popoverBox = new Gtk.Box({ orientation: Gtk.Orientation.VERTICAL, spacing: 2 })
  const popover = new Gtk.Popover({ child: popoverBox })

  popover.connect('show', () => {
    let child
    while ((child = popoverBox.get_first_child())) {
      popoverBox.remove(child)
    }

    getOtherPortfolios().forEach(portfolio => {
      const button = new Gtk.Button({ label: portfolio.name, has_frame: false })

      button.connect('clicked', () => {
        popover.popdown()
        onMove(portfolio.id)
      })

      popoverBox.append(button)
    })
  })

  return new Gtk.MenuButton({
    icon_name: 'send-to-symbolic',
    tooltip_text: Translations.MISC.MOVE_TO_PORTFOLIO,
    has_frame: false,
    popover,
    visible: getOtherPortfolios().length > 0
  })
}

export const SymbolRow = GObject.registerClass({
  GTypeName: 'StockExtension-SymbolRow',
}, class SymbolRow extends ListRow {
  constructor ({ item, model, getOtherPortfolios, onMove }) {
    const { name, symbol, showInTicker } = item.data

    super({
      item,
      model,
      label: `${name} (${symbol}${showInTicker ? Translations.SETTINGS.SHOW_IN_TICKER_INFO : ''})`,
      removeAction: 'symbol.remove',
      extraButtons: [createMoveButton(getOtherPortfolios, targetId => onMove(symbol, targetId))]
    })

    const viewBox = this.child
    this.child = null

    this._stack = new Gtk.Stack()
    this._stack.add_named(viewBox, 'display')
    this._stack.add_named(this._createEditBox(), 'edit')
    this.child = this._stack
  }

  edit () {
    if (this._stack.visible_child_name === 'edit') {
      return
    }

    const { name, symbol, showInTicker } = this.item.data

    this._nameEntry.text = name || ''
    this._symbolEntry.text = symbol || ''
    this._showInTickerCheckButton.active = Boolean(showInTicker)

    this._stack.visible_child_name = 'edit'
  }

  _stopEdit () {
    this._stack.visible_child_name = 'display'
  }

  _save () {
    const list = this.get_parent()
    const index = this.get_index()
    const viewport = this.get_ancestor(Gtk.Viewport)

    // A changed item gets a new row, which takes over the focus. It has no position yet, so scrolling to it
    // would jump to the top.
    viewport.scroll_to_focus = false
    this._stopEdit()
    this._model.edit(this.item.id, {
      name: this._nameEntry.text,
      symbol: this._symbolEntry.text,
      showInTicker: this._showInTickerCheckButton.active,
      provider: FINANCE_PROVIDER.YAHOO
    })
    list.get_row_at_index(index).grab_focus()
    viewport.scroll_to_focus = true
  }

  _createEditBox () {
    this._nameEntry = new Gtk.Entry({ max_width_chars: 25, placeholder_text: Translations.SETTINGS.QUOTE_NAME })
    this._symbolEntry = new Gtk.Entry({ max_width_chars: 25, placeholder_text: Translations.SETTINGS.SYMBOL })
    this._showInTickerCheckButton = new Gtk.CheckButton({ label: Translations.SETTINGS.SHOW_IN_TICKER_LABEL })

    const saveButton = new Gtk.Button({ icon_name: 'object-select-symbolic', has_frame: false })
    saveButton.connect('clicked', () => this._save())

    const controller = new Gtk.ShortcutController()
    controller.add_shortcut(new Gtk.Shortcut({
      trigger: Gtk.ShortcutTrigger.parse_string('Escape'),
      action: Gtk.CallbackAction.new(() => {
        this._stopEdit()
        return true
      }),
    }))
    this._nameEntry.add_controller(controller)

    const editBox = createRowBox()
    const widgets = [this._nameEntry, this._symbolEntry, this._showInTickerCheckButton, saveButton]
    widgets.forEach(widget => editBox.append(widget))

    return editBox
  }
})
