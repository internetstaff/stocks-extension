import Clutter from 'gi://Clutter'
import GObject from 'gi://GObject'
import St from 'gi://St'
import { boxOrientation } from '../compat.js'

import { Translations } from '../../lib/translations.js'

export const FlatList = GObject.registerClass({
  GTypeName: 'StockExtension_FlatList',
  Signals: {
    'clicked-item': {
      param_types: [GObject.TYPE_OBJECT]
    }
  }
}, class FlatList extends St.ScrollView {
  _init () {
    super._init({
      style_class: 'scroll-box',
      overlay_scrollbars: true,
      x_expand: true,
      y_expand: true,
      clip_to_allocation: true,
      hscrollbar_policy: St.PolicyType.NEVER,
      vscrollbar_policy: St.PolicyType.AUTOMATIC
    })

    this._content = new St.BoxLayout({
      style_class: 'flatlist',
      ...boxOrientation(Clutter.Orientation.VERTICAL),
      x_expand: true,
      y_expand: true
    })

    this.add_child(this._content)
  }

  // without the loading and error infos, they are no cards
  get items () {
    return this._content.get_children().map(i => i.child).filter(item => item?.cardItem)
  }

  clear_list_items () {
    this._content.destroy_all_children()
  }

  show_loading_info (text) {
    this.clear_list_items()

    const listInfo = new St.Button({
      style_class: 'flat-list-loading-text',

      label: text || Translations.LOADING_DATA
    })

    this._content.add_child(listInfo)
  }

  show_error_info (text) {
    this.clear_list_items()

    const errorInfo = new St.Button({
      style_class: 'flat-list-error-text',
      label: text || Translations.ERROR_LOADING_DATA
    })

    this._content.add_child(errorInfo)
  }

  addItem (item) {
    item.connect('clicked', () => {
      this.emit('clicked-item', item)
    })

    this._content.add_child(new St.Bin({ child: item }))
  }
})
