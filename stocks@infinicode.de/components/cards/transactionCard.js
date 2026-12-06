import Clutter from 'gi://Clutter'
import GObject from 'gi://GObject'
import St from 'gi://St'
import { boxOrientation } from '../../helpers/compat.js'

import { IconButton } from '../buttons/iconButton.js'
import { TransactionFigures } from './transactionFigures.js'
import { annualizedPercent, formatAmount, formatDate, formatDuration, formatMoney } from '../../helpers/data.js'
import { Translations } from '../../helpers/translations.js'
import { TRANSACTION_TYPES } from '../../services/meta/generic.js'

import * as TransactionService from '../../services/transactionService.js'

export const TransactionCard = GObject.registerClass({
  GTypeName: 'StockExtension_TransactionCard'
}, class TransactionCard extends St.Button {
  _init ({ portfolioId, transaction, quoteSummary, mainEventHandler, settings }) {
    super._init({
      style_class: 'card message transaction-card',
      can_focus: true,
      x_expand: true
    })

    this.cardItem = transaction || {}
    this._quoteSummary = quoteSummary
    this._portfolioId = portfolioId
    this._mainEventHandler = mainEventHandler
    this._settings = settings

    const vContentBox = new St.BoxLayout({
      ...boxOrientation(Clutter.Orientation.VERTICAL),
      x_expand: true
    })
    this.set_child(vContentBox)

    const cardHeaderBox = this._createCardHeader()
    vContentBox.add_child(cardHeaderBox)

    if (this.cardItem.type === TRANSACTION_TYPES.BUY) {
      const detailBox = this._createDetailBox({ transaction, quoteSummary })
      vContentBox.add_child(detailBox)
    }

    this.connect('destroy', this._onDestroy.bind(this))
    this._sync()
  }

  _createCardHeader () {
    const headerBox = new St.BoxLayout({
      style_class: 'header-box',
      x_expand: true,
      y_expand: true,
      y_align: Clutter.ActorAlign.CENTER
    })

    const leftBox = this._createStockInfo()
    const quickIconBox = this._createQuickIconBox()

    headerBox.add_child(leftBox)
    headerBox.add_child(quickIconBox)

    return headerBox
  }

  _createStockInfo () {
    const stockInformationBox = new St.BoxLayout({
      style_class: 'stock-information-box',
      x_expand: true,
      y_expand: true,
      y_align: Clutter.ActorAlign.CENTER,
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    const titleBox = new St.BoxLayout({ y_align: Clutter.ActorAlign.CENTER })

    titleBox.add_child(new St.Label({
      style_class: `transaction-type-badge ${this.cardItem.type}`,
      text: this._transactionTypeLabel(),
      y_align: Clutter.ActorAlign.CENTER
    }))

    titleBox.add_child(new St.Label({
      style_class: 'transaction-title fwb',
      text: `${formatAmount(this.cardItem.amount)} @ ${formatMoney(this.cardItem.price, this._quoteSummary.CurrencySymbol)}`,
      y_align: Clutter.ActorAlign.CENTER
    }))

    stockInformationBox.add_child(titleBox)

    const metaLabel = new St.Label({
      style_class: 'transaction-meta small-text',
      text: this._metaText(),
      opacity: 170
    })

    stockInformationBox.add_child(metaLabel)

    if (this.cardItem.type === TRANSACTION_TYPES.SELL && this.cardItem.sold !== this.cardItem.amount) {
      const additionalInformationLabel = new St.Label({
        style_class: 'additional-stock-information-label small-text fwb'
      })

      additionalInformationLabel.text = `${Translations.TRANSACTIONS.UNSOLD_ITEMS.format(this.cardItem.amount - this.cardItem.sold)}`

      stockInformationBox.add_child(additionalInformationLabel)
    }

    return stockInformationBox
  }

  _transactionTypeLabel () {
    const typeKey = Object.keys(TRANSACTION_TYPES).find(key => TRANSACTION_TYPES[key] === this.cardItem.type)

    return typeKey ? Translations.STOCKS.TRANSACTION_TYPE[typeKey] : this.cardItem.type
  }

  // "Aug 15, 1971", plus how long the position has been held while it is still open
  _metaText () {
    const date = formatDate(this.cardItem.date)
    const isOpenBuy = this.cardItem.type === TRANSACTION_TYPES.BUY && this.cardItem.amount - (this.cardItem.soldAmount || 0) > 0
    const duration = isOpenBuy ? formatDuration(this.cardItem.date) : null

    return duration ? `${date} · ${Translations.TRANSACTIONS.HELD.format(duration)}` : date
  }

  _createQuickIconBox () {
    const quickIconBox = new St.BoxLayout({
      style_class: 'content-box',
      y_expand: false,
      y_align: Clutter.ActorAlign.CENTER
    })

    this._actionsBox = new St.BoxLayout({ y_align: Clutter.ActorAlign.CENTER })

    this._actionsBox.add_child(new IconButton({
      isCustomIcon: false,
      icon_name: 'user-trash-symbolic',
      style_class: 'button quick-action',
      icon_size: 14,
      onClick: () => this._setConfirmingDelete(true)
    }))

    this._actionsBox.add_child(new IconButton({
      isCustomIcon: false,
      icon_name: 'document-edit-symbolic',
      style_class: 'button quick-action',
      icon_size: 14,
      onClick: () => this._editItem()
    }))

    // destroying a button from inside its own click handler is fragile, so swap visibility instead
    this._confirmBox = new St.BoxLayout({ y_align: Clutter.ActorAlign.CENTER, visible: false })

    const cancelButton = new St.Button({
      style_class: 'button quick-action transaction-cancel-button',
      label: Translations.MISC.CANCEL,
      can_focus: true,
      y_align: Clutter.ActorAlign.CENTER
    })

    cancelButton.connect('clicked', () => this._setConfirmingDelete(false))

    const deleteButton = new St.Button({
      style_class: 'button quick-action transaction-delete-button',
      label: Translations.MISC.DELETE,
      can_focus: true,
      y_align: Clutter.ActorAlign.CENTER
    })

    deleteButton.connect('clicked', () => this._removeItem())

    this._confirmBox.add_child(cancelButton)
    this._confirmBox.add_child(deleteButton)

    quickIconBox.add_child(this._actionsBox)
    quickIconBox.add_child(this._confirmBox)

    return quickIconBox
  }

  _setConfirmingDelete (confirming) {
    this._actionsBox.visible = !confirming
    this._confirmBox.visible = confirming
  }

  _createDetailBox ({ transaction, quoteSummary }) {
    const remainingAmount = transaction.amount - (transaction.soldAmount || 0)
    const isOpen = remainingAmount > 0

    return new TransactionFigures({
      currencySymbol: quoteSummary.CurrencySymbol,
      cost: transaction.cost,
      value: isOpen ? transaction.value : null,
      gain: isOpen ? transaction.total : null,
      gainPercent: isOpen && transaction.unrealizedCost > 0 ? (transaction.total / transaction.unrealizedCost) * 100 : transaction.totalPercent,
      annualizedPercent: isOpen ? annualizedPercent(transaction.value, transaction.unrealizedCost, transaction.date) : null,
      secondary: [
        { label: Translations.MISC.TODAY, change: isOpen ? transaction.today : null, percent: transaction.todayPercent },
        { label: Translations.STOCKS.REALIZED, change: transaction.realized, percent: transaction.realizedPercent }
      ]
    })
  }

  _editItem () {
    this._mainEventHandler.emit('show-screen', {
      screen: 'edit-transaction',
      additionalData: {
        portfolioId: this._portfolioId,
        item: this._quoteSummary,
        transaction: this.cardItem
      }
    })
  }

  _removeItem () {
    TransactionService.remove({ portfolioId: this._portfolioId, transaction: this.cardItem, symbol: this._quoteSummary.Symbol, settings: this._settings })
  }

  _sync () {
  }

  _onDestroy () {
  }
})
