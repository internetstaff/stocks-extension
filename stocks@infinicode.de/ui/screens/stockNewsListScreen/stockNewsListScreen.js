import Clutter from 'gi://Clutter'
import GObject from 'gi://GObject'
import St from 'gi://St'
import { boxOrientation } from '../../compat.js'
import Gio from 'gi://Gio'

import { createDetailsTabs } from '../../buttons/detailsTabs.js'
import { NewsCard } from '../../cards/newsCard.js'
import { FlatList } from '../../flatList/flatList.js'
import { SearchBar } from '../../searchBar/searchBar.js'

import { removeCache } from '../../../lib/data.js'
import { Translations } from '../../../lib/translations.js'

import { logUnlessCancelled } from '../../../services/fetch.js'
import { getNewsList } from '../../../services/yahooService.js'

export const StockNewsListScreen = GObject.registerClass({
  GTypeName: 'StockExtension_StockNewsListScreen'
}, class StockNewsListScreen extends St.BoxLayout {
  _init ({ quoteSummary, portfolioId, mainEventHandler, settings }) {
    super._init({
      style_class: 'screen stock-details-screen',
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    this._mainEventHandler = mainEventHandler
    this._settings = settings
    this._passedQuoteSummary = quoteSummary
    this._portfolioId = portfolioId

    this._isRendering = false
    this._isDestroyed = false
    this._showLoadingInfoTimeoutId = null

    this._searchBar = new SearchBar({ back_screen_name: 'overview', mainEventHandler: this._mainEventHandler })
    this._list = new FlatList()

    const detailsTabs = createDetailsTabs({
      selected: 'stock-news-list',
      portfolioId: this._portfolioId,
      quoteSummary: this._passedQuoteSummary,
      mainEventHandler: this._mainEventHandler
    })

    this.add_child(this._searchBar)
    this.add_child(detailsTabs)
    this.add_child(this._list)

    this.connect('destroy', this._onDestroy.bind(this))

    this._searchBar.connect('refresh', () => {
      removeCache(`news_${this._passedQuoteSummary.Provider}_${this._passedQuoteSummary.Symbol}`)
      this._loadData()
    })

    this._searchBar.connect('text-change', (sender, searchText) => this._filter_results(searchText))

    this._list.connect('clicked-item', (sender, item) => Gio.AppInfo.launch_default_for_uri_async(item.cardItem.Link, null, null, null))

    this._loadData()
  }

  async _loadData () {
    if (this._showLoadingInfoTimeoutId || this._isRendering) {
      return
    }

    this._isRendering = true

    this._showLoadingInfoTimeoutId = setTimeout(() => this._list.show_loading_info(), 500)

    try {
      const newsList = await getNewsList({
        symbol: this._passedQuoteSummary.Symbol,
        provider: this._passedQuoteSummary.Provider,
        settings: this._settings
      })

      if (this._isDestroyed) {
        return
      }

      if (newsList.Error) {
        this._list.show_error_info(Translations.ERROR_LOADING_DATA)
        return
      }

      this._list.clear_list_items()

      newsList.Items.forEach(newsItem => {
        this._list.addItem(new NewsCard(newsItem))
      })

      this._filter_results(this._searchBar.search_text())
    } catch (e) {
      logUnlessCancelled(e)

      if (!this._isDestroyed) {
        this._list.show_error_info(Translations.ERROR_LOADING_DATA)
      }
    } finally {
      // Always reset, otherwise a failed load would block every later refresh
      this._showLoadingInfoTimeoutId = clearTimeout(this._showLoadingInfoTimeoutId)
      this._isRendering = false
    }
  }

  _filter_results (searchText) {
    const listItems = this._list.items

    listItems.forEach(item => {
      const data = item.cardItem

      if (!searchText) {
        item.visible = true
        return
      }

      const searchContent = `${data.Title} ${data.Description}`.toUpperCase()

      item.visible = searchContent.includes(searchText.toUpperCase())
    })
  }

  _onDestroy () {
    this._isDestroyed = true

    if (this._showLoadingInfoTimeoutId) {
      clearTimeout(this._showLoadingInfoTimeoutId)
    }
  }
})
