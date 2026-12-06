import Clutter from 'gi://Clutter'
import GObject from 'gi://GObject'
import St from 'gi://St'
import { boxOrientation } from '../../helpers/compat.js'
import Pango from 'gi://Pango'

import { formatDateTime } from '../../helpers/data.js'

const MAX_DESCRIPTION_LENGTH = 200

// Feeds already cut their descriptions off ("a starting......"); normalise to a single
// ellipsis and keep the preview to a few lines
const summarize = (text) => {
  let result = (text || '').replace(/\s+/g, ' ').replace(/[.…\s]+$/, '')

  if (!result) {
    return ''
  }

  if (result.length > MAX_DESCRIPTION_LENGTH) {
    result = result.substring(0, MAX_DESCRIPTION_LENGTH).replace(/\s+\S*$/, '').replace(/[,;:\s]+$/, '')
  }

  return result + '…'
}

export const NewsCard = GObject.registerClass({
  GTypeName: 'StockExtension_NewsCard'
}, class NewsCard extends St.Button {
  _init (newsItem) {
    super._init({
      style_class: 'card message news-card',
      can_focus: true,
      x_expand: true
    })

    this.cardItem = newsItem

    const vContentBox = new St.BoxLayout({
      ...boxOrientation(Clutter.Orientation.VERTICAL),
      x_expand: true
    })
    this.set_child(vContentBox)

    const newsContent = this._createNewsContent()

    vContentBox.add_child(newsContent)

    this.connect('destroy', this._onDestroy.bind(this))
    this._sync()
  }

  _createNewsContent () {
    const newsContentBox = new St.BoxLayout({
      style_class: 'news-content-box',
      x_expand: true,
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    const newsDetailsLabel = new St.Label({
      style_class: 'news-details small-text fwb',
      x_expand: true,
      text: formatDateTime(this.cardItem.Date),
      opacity: 160
    })

    newsContentBox.add_child(newsDetailsLabel)

    const newsTitleLabel = new St.Label({
      style_class: 'news-title fwb',
      x_expand: true,
      y_expand: true,
      text: this.cardItem.Title
    })

    newsTitleLabel.get_clutter_text().set({
      line_wrap: true,
      line_wrap_mode: Pango.WrapMode.WORD_CHAR,
      ellipsize: Pango.EllipsizeMode.NONE
    })

    newsContentBox.add_child(newsTitleLabel)

    const description = summarize(this.cardItem.Description)

    if (description) {
      const descriptionLabel = new St.Label({
        style_class: 'news-description',
        x_expand: true,
        text: description,
        opacity: 190
      })

      descriptionLabel.get_clutter_text().set({
        line_wrap: true,
        line_wrap_mode: Pango.WrapMode.WORD_CHAR,
        ellipsize: Pango.EllipsizeMode.NONE
      })

      newsContentBox.add_child(descriptionLabel)
    }

    return newsContentBox
  }

  _sync () {
  }

  _onDestroy () {
  }
})
