import Clutter from 'gi://Clutter'
import GObject from 'gi://GObject'
import St from 'gi://St'
import { boxOrientation } from '../../compat.js'

import { ButtonGroup } from '../../buttons/buttonGroup.js'
import { createDetailsTabs } from '../../buttons/detailsTabs.js'
import { Chart } from '../../chart/chart.js'
import { StockDetails } from '../../stocks/stockDetails.js'
import { SearchBar } from '../../searchBar/searchBar.js'

import { clearCache, formatChange, formatDateTime, formatMoney, formatPercent, getStockColorStyleClass } from '../../../lib/data.js'
import { Translations } from '../../../lib/translations.js'

import { CHART_RANGES, CHART_RANGES_MAX_GAP } from '../../../lib/meta/generic.js'
import { logUnlessCancelled } from '../../../services/fetch.js'
import { getHistoricalQuotes, getQuoteSummary } from '../../../services/yahooService.js'

export const StockDetailsScreen = GObject.registerClass({
  GTypeName: 'StockExtension_StockDetailsScreen'
}, class StockDetailsScreen extends St.BoxLayout {
  _init ({ portfolioId, quoteSummary, mainEventHandler, settings }) {
    super._init({
      style_class: 'screen stock-details-screen',
      ...boxOrientation(Clutter.Orientation.VERTICAL)
    })

    this._mainEventHandler = mainEventHandler
    this._settings = settings

    this._passedQuoteSummary = quoteSummary
    this._portfolioId = portfolioId
    this._selectedChartRange = CHART_RANGES.INTRADAY
    this._quoteSummary = null
    this._chartRequestId = 0
    this._isDestroyed = false

    this.connect('destroy', () => { this._isDestroyed = true })

    this._sync().catch(logUnlessCancelled)
  }

  async _sync () {
    const [quoteSummary, quoteHistorical] = await Promise.all([
      getQuoteSummary({
        symbol: this._passedQuoteSummary.Symbol,
        provider: this._passedQuoteSummary.Provider,
        fallbackName: this._passedQuoteSummary.FullName,
        settings: this._settings
      }),
      getHistoricalQuotes({
        symbol: this._passedQuoteSummary.Symbol,
        provider: this._passedQuoteSummary.Provider,
        range: this._selectedChartRange,
        settings: this._settings
      })
    ])

    if (this._isDestroyed) {
      return
    }

    this._isIntrayDayChart = CHART_RANGES.INTRADAY === this._selectedChartRange

    this._quoteSummary = quoteSummary

    this.destroy_all_children()

    const searchBar = new SearchBar({
      back_screen_name: 'overview',
      showFilterInputBox: false,
      mainEventHandler: this._mainEventHandler
    })

    searchBar.connect('refresh', () => {
      clearCache()
      this._sync().catch(logUnlessCancelled)
    })

    const detailsTabs = createDetailsTabs({
      selected: 'stock-details',
      portfolioId: this._portfolioId,
      quoteSummary: this._passedQuoteSummary,
      mainEventHandler: this._mainEventHandler
    })

    const stockDetails = new StockDetails({ quoteSummary })

    const chartRangeButtonGroup = new ButtonGroup({
      buttons: Object.keys(CHART_RANGES).map(range => ({
        label: Translations.CHART.RANGES[range],
        value: CHART_RANGES[range],
        selected: CHART_RANGES[range] === this._selectedChartRange
      }))
    })

    this._chartRangeButtonGroup = chartRangeButtonGroup

    chartRangeButtonGroup.connect('clicked', (_, stButton) => {
      this._selectedChartRange = stButton.buttonData.value

      // only swap the chart instead of rebuilding the whole screen (including the clicked button)
      this._updateChartSelection()
      this._updateChart().catch(logUnlessCancelled)
    })

    this._chart = this._createChart(quoteHistorical)

    const chartValueHoverBox = new St.BoxLayout({
      style_class: 'chart-hover-box',
      x_align: Clutter.ActorAlign.CENTER
    })

    this._chartValueLabel = new St.Label({ style_class: 'chart-hover-label', text: `` })
    this._chartValueChangeLabel = new St.Label({ style_class: 'chart-hover-change-label', text: `` })

    chartValueHoverBox.add_child(this._chartValueLabel)
    chartValueHoverBox.add_child(this._chartValueChangeLabel)

    this.add_child(searchBar)

    this.add_child(detailsTabs)
    this.add_child(stockDetails)

    this.add_child(chartRangeButtonGroup)
    this.add_child(this._chart)
    this.add_child(chartValueHoverBox)
  }

  _createChart (quoteHistorical) {
    const chart = new Chart({
      data: quoteHistorical.Data,
      x1: quoteHistorical.MarketStart,
      x2: quoteHistorical.MarketEnd,
      barData: quoteHistorical.VolumeData,
      additionalYData: this._isIntrayDayChart ? [this._quoteSummary.PreviousClose] : [],
      maxGapSize: CHART_RANGES_MAX_GAP[this._selectedChartRange],
      referenceValue: this._isIntrayDayChart ? this._quoteSummary.PreviousClose : null,
      onDraw: this._onChartDraw.bind(this),
      emptyText: Translations.CHART.NO_DATA
    })

    // TODO: figure out how we can determine if chart lost focus
    chart.connect('chart-hover', (item, x, y) => {
      if (!x) {
        this._chartValueLabel.text = ''
        this._chartValueChangeLabel.text = ''
        return
      }

      // without a price the change is unknown (NaN), null would count as a price of 0
      const close = this._quoteSummary.Close ?? NaN
      const changePercentage = (close / y * 100) - 100
      const changeAbsolute = close - y
      const currency = this._quoteSummary.CurrencySymbol

      const changeColorStyleClass = getStockColorStyleClass(changePercentage)

      this._chartValueLabel.text = `${formatDateTime(x)}  ${formatMoney(y, currency)}`
      this._chartValueChangeLabel.text = `${formatChange(changeAbsolute, currency)} (${formatPercent(changePercentage)})`
      this._chartValueChangeLabel.style_class = `chart-hover-change-label ${changeColorStyleClass}`
    })

    return chart
  }

  _updateChartSelection () {
    this._chartRangeButtonGroup._content.get_children().forEach(stButton => {
      if (stButton.buttonData.value === this._selectedChartRange) {
        stButton.add_style_class_name('selected')
      } else {
        stButton.remove_style_class_name('selected')
      }
    })
  }

  async _updateChart () {
    const requestId = ++this._chartRequestId

    const quoteHistorical = await getHistoricalQuotes({
      symbol: this._passedQuoteSummary.Symbol,
      provider: this._passedQuoteSummary.Provider,
      range: this._selectedChartRange,
      settings: this._settings
    })

    // screen replaced / destroyed or another range was selected in the meantime
    if (this._isDestroyed || requestId !== this._chartRequestId) {
      return
    }

    this._isIntrayDayChart = CHART_RANGES.INTRADAY === this._selectedChartRange

    const oldChart = this._chart
    const newChart = this._createChart(quoteHistorical)

    this._chartValueLabel.text = ''
    this._chartValueChangeLabel.text = ''

    this.insert_child_below(newChart, oldChart)
    this._chart = newChart

    oldChart.destroy()
  }

  _onChartDraw ({ width, height, cairoContext, secondaryColor }) {
    if (this._isIntrayDayChart && this._quoteSummary && this._quoteSummary.PreviousClose) {
      const [minValueY, maxValueY] = this._chart.getYRange()

      const convertedValue = this._chart.encodeValue(this._quoteSummary.PreviousClose, minValueY, maxValueY, 0, height)

      this._chart.draw_line({
        x1: 0,
        x2: width,
        y1: height - convertedValue,
        y2: height - convertedValue,
        color: secondaryColor,
        lineWidth: 1,
        dashed: true,
        cairoContext
      })
    }
  }
})
