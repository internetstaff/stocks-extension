import Clutter from 'gi://Clutter'
import GObject from 'gi://GObject'
import St from 'gi://St'
import { boxOrientation } from '../../helpers/compat.js'

import { formatMoney, roundOrDefault, getStockColorStyleClass } from '../../helpers/data.js'
import { Translations } from '../../helpers/translations.js'
import { TransactionFigures } from './transactionFigures.js'


export const TransactionSummaryCard = GObject.registerClass({
  GTypeName: 'StockExtension_TransactionSummaryCard'
}, class TransactionSummaryCard extends St.Button {
  _init (quoteSummary, transactionResult) {
    super._init({
      style_class: 'card message stock-card',
      can_focus: true,
      x_expand: true
    })

    this.cardItem = quoteSummary
    this._transaction = transactionResult

    const vContentBox = new St.BoxLayout({
      ...boxOrientation(Clutter.Orientation.VERTICAL),
      x_expand: true
    })
    this.set_child(vContentBox)

    const cardHeaderBox = this._createCardHeader()
    const detailBox = this._createDetailBox({ quoteSummary, transactionResult })

    vContentBox.add_child(cardHeaderBox)
    vContentBox.add_child(detailBox)

    this.connect('destroy', this._onDestroy.bind(this))
    this._sync()
  }

  _createCardHeader () {
    const headerBox = new St.BoxLayout({
      style_class: 'header-box',
      x_expand: true,
      y_align: Clutter.ActorAlign.CENTER
    })

    const leftBox = this._createStockInfo()
    const rightBox = this._createQuoteInfo()

    headerBox.add_child(leftBox)
    headerBox.add_child(rightBox)

    return headerBox
  }

  _createStockInfo () {
    const stockInformationBox = new St.BoxLayout({
      style_class: 'stock-information-box',
      x_expand: true,
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    const quoteLabel = new St.Label({
      style_class: 'fwb stock-full-name',
      text: this.cardItem.FullName
    })

    stockInformationBox.add_child(quoteLabel)

    return stockInformationBox
  }

  _createQuoteInfo () {
    const quoteInformationBox = new St.BoxLayout({
      style_class: 'quote-information-box',
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    const quoteInformationPriceBox = this._createRegularAdditionalInformationBox()

    if (!this.cardItem.Error) {
      quoteInformationBox.add_child(quoteInformationPriceBox)
    }

    return quoteInformationBox
  }

  _createRegularAdditionalInformationBox () {
    const quoteColorStyleClass = getStockColorStyleClass(this.cardItem.Change)

    const infoBox = new St.BoxLayout({
      style_class: 'info-section-box tar',
      x_align: Clutter.ActorAlign.END
    })

    const regularQuoteLabel = new St.Label({
      style_class: `quote-label ${quoteColorStyleClass}`,
      text: formatMoney(this.cardItem.Close, this.cardItem.CurrencySymbol)
    })

    const quoteChangeLabel = new St.Label({
      style_class: `fwb ${quoteColorStyleClass}`,
      text: formatMoney(this.cardItem.Change, this.cardItem.CurrencySymbol)
    })

    const quoteChangePercentLabel = new St.Label({
      style_class: `fwb ${quoteColorStyleClass}`,
      text: `${roundOrDefault(this.cardItem.ChangePercent)} %`
    })

    const openBracket = new St.Label({
      style_class: 'fwb',
      text: ' ('
    })

    const closeBracket = new St.Label({
      style_class: 'fwb',
      text: ')'
    })

    const placeHolder = new St.Label({
      style_class: 'fwb',
      text: ' | '
    })

    infoBox.add_child(regularQuoteLabel)
    infoBox.add_child(openBracket)
    infoBox.add_child(quoteChangeLabel)
    infoBox.add_child(placeHolder)
    infoBox.add_child(quoteChangePercentLabel)
    infoBox.add_child(closeBracket)

    return infoBox
  }

  _createDetailBox ({ quoteSummary, transactionResult }) {
    return new TransactionFigures({
      currencySymbol: quoteSummary.CurrencySymbol,
      cost: transactionResult.unrealizedCost,
      value: transactionResult.value,
      gain: transactionResult.total,
      gainPercent: transactionResult.totalPercent,
      secondary: [
        { label: Translations.MISC.TODAY, change: transactionResult.today, percent: transactionResult.todayPercent },
        { label: Translations.MISC.ALLTIME, change: transactionResult.alltime, percent: transactionResult.alltimePercent },
        { label: Translations.STOCKS.REALIZED, change: transactionResult.realized, percent: transactionResult.realizedPercent }
      ]
    })
  }

  _sync () {
  }

  _onDestroy () {
  }
})
