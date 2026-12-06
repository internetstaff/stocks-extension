import Cogl from 'gi://Cogl'
import GObject from 'gi://GObject'
import St from 'gi://St'

import { closest, fallbackIfNaN, isNullOrEmpty, isNullOrUndefined, getComplementaryColor } from '../../helpers/data.js'

export const Chart = GObject.registerClass({
  GTypeName: 'StockExtension_Chart',
  Signals: {
    'chart-hover': {
      param_types: [GObject.TYPE_DOUBLE, GObject.TYPE_DOUBLE]
    }
  }
}, class Chart extends St.DrawingArea {
  _init ({ data, x1, x2, barData, onDraw, additionalYData, maxGapSize, emptyText, referenceValue }) {
    super._init({
      style_class: 'chart',
      x_expand: true,
      y_expand: true,
      reactive: true
    })

    // time series data, [[x, y]]; x = timestamp , y = value
    // removeTimeGaps probably alter original x value but adds the original to end [[xModified, yOriginal, xOriginal]]
    const [cleanedData, totalTimeShiftMillis] = this.removeTimeGaps(data, maxGapSize)
    this.data = cleanedData

    const [cleanedBarData] = this.removeTimeGaps(barData, maxGapSize)
    this.barData = cleanedBarData

    this.x1 = x1
    this.x2 = x2 - totalTimeShiftMillis

    this._selectedX = null
    this._selectedY = null
    this._onDraw = onDraw
    this._emptyText = emptyText || ''
    // value the trend color is judged against (e.g. previous close on intraday), defaults to the first value
    this._referenceValue = referenceValue
    this._additionalYData = additionalYData || []
    this._userLines = []

    this.connect('repaint', this._draw.bind(this))
    this.connect('button-press-event', this._onClick.bind(this))
    this.connect('motion-event', this._onHover.bind(this))
    this.connect('leave-event', this._onLeave.bind(this))
  }

  // get_width/get_height return the preferred size for actors that were not allocated yet,
  // so also check for a real allocation, otherwise Clutter warns about stage views
  _isReady () {
    return !!this.get_stage() && this.has_allocation() && this.get_width() > 0 && this.get_height() > 0
  }

  _draw () {
    if (isNullOrEmpty(this.data)) {
      this._draw_empty_hint()
      return
    }

    // Check if the actor has been allocated before trying to draw
    if (!this._isReady()) {
      return
    }

    const cairoContext = this.get_context()
    const [width, height] = this.get_surface_size()

    this._surfaceWidth = width
    this._surfaceHeight = height

    // get primary color from themes
    const themeNode = this.get_theme_node()

    // FIXME: it would be nice to have some basic color sets in gnome-shell
    const fgColor = themeNode.get_foreground_color()

    const newColorString = getComplementaryColor(fgColor.to_string().slice(1, 7), false)
    const secondaryColor = Cogl.Color.from_string(`${newColorString}ff`)[1]

    const baseParams = {
      cairoContext,
      width,
      height,
      primaryColor: fgColor,
      secondaryColor: secondaryColor
    }

    this._draw_line_chart(baseParams)
    this._draw_volume_bars(baseParams)
    this._draw_crosshair(baseParams)
    this._draw_user_lines(baseParams)

    if (this._onDraw) {
      this._onDraw(baseParams)
    }

    // dispose cairo stuff
    cairoContext.$dispose()
  }

  _draw_empty_hint () {
    if (!this._emptyText || !this._isReady()) {
      return
    }

    const [width, height] = this.get_surface_size()

    if (width === 0 || height === 0) {
      return
    }

    const cairoContext = this.get_context()
    const fgColor = this.get_theme_node().get_foreground_color()

    cairoContext.setSourceRGBA(fgColor.red, fgColor.green, fgColor.blue, 0.6)
    cairoContext.selectFontFace('sans-serif', 0, 0)
    cairoContext.setFontSize(14)

    const extents = cairoContext.textExtents(this._emptyText)
    cairoContext.moveTo((width - extents.width) / 2 - extents.xBearing, (height - extents.height) / 2 - extents.yBearing)
    cairoContext.showText(this._emptyText)

    cairoContext.$dispose()
  }

  // The value green / red is judged against: previous close on intraday, otherwise the first value
  _getReferenceValue () {
    if (Number.isFinite(this._referenceValue)) {
      return this._referenceValue
    }

    const first = this.data.find(item => !isNullOrUndefined(item[1]))

    return first ? first[1] : null
  }

  // Parts of the line above the reference are green, parts below are red; the area in between is tinted lightly
  _draw_line_chart ({ width, height, cairoContext }) {
    const seriesData = this._transformSeriesData(this.data, width, height)
      .filter(([valueX, valueY]) => Number.isFinite(valueX) && !isNullOrUndefined(fallbackIfNaN(valueY, null)))

    if (!seriesData.length) {
      return
    }

    const [minValueY, maxValueY] = this.getYRange()
    const referenceValue = this._getReferenceValue()
    const referenceY = Math.min(height, Math.max(0, height - this.encodeValue(referenceValue, minValueY, maxValueY, 0, height)))

    const lastX = seriesData[seriesData.length - 1][0]
    const firstX = seriesData[0][0]

    const drawPath = () => {
      seriesData.forEach(([valueX, valueY], index) => {
        if (index === 0) {
          cairoContext.moveTo(valueX, height - valueY)
        } else {
          cairoContext.lineTo(valueX, height - valueY)
        }
      })
    }

    const drawPart = ({ top, bottom, color: [red, green, blue] }) => {
      cairoContext.save()
      cairoContext.rectangle(0, top, width, bottom - top)
      cairoContext.clip()

      drawPath()
      cairoContext.setLineWidth(1.5)
      cairoContext.setLineJoin(1)
      cairoContext.setSourceRGBA(red, green, blue, 1)
      cairoContext.strokePreserve()

      cairoContext.lineTo(lastX, referenceY)
      cairoContext.lineTo(firstX, referenceY)
      cairoContext.closePath()
      cairoContext.setSourceRGBA(red, green, blue, 0.16)
      cairoContext.fill()

      cairoContext.restore()
    }

    drawPart({ top: 0, bottom: referenceY, color: [0.094, 0.627, 0.278] })
    drawPart({ top: referenceY, bottom: height, color: [0.957, 0.306, 0.247] })
  }

  _draw_volume_bars ({ width, height, cairoContext, primaryColor }) {
    if (isNullOrEmpty(this.barData)) {
      return
    }

    const volumeBarsHeight = height * 0.20 // use the 20% space at bottom
    const seriesData = this._transformSeriesData(this.barData, width, volumeBarsHeight)

    const barWidth = 3
    const barWidthPerSide = barWidth / 3 // left, middle, right

    cairoContext.setSourceRGBA(primaryColor.red, primaryColor.green, primaryColor.blue, 0.22)

    cairoContext.moveTo(0, height)

    seriesData.forEach(([valueX, valueY]) => {
      if (isNullOrUndefined(valueX) || isNullOrUndefined(fallbackIfNaN(valueY, null))) {
        return
      }

      const x_start = valueX - barWidthPerSide
      const x_end = valueX + barWidthPerSide

      cairoContext.lineTo(x_start, height)
      cairoContext.lineTo(x_start, height - valueY)
      cairoContext.lineTo(x_end, height - valueY)
      cairoContext.lineTo(x_end, height)
    })

    cairoContext.lineTo(0, height)
    cairoContext.fill()
  }

  _draw_crosshair ({ width, height, cairoContext, secondaryColor }) {
    if (this._selectedX) {
      this.draw_line({
        y1: 0,
        y2: height,
        x1: this._selectedX,
        x2: this._selectedX,
        cairoContext,
        color: secondaryColor
      })
    }

    if (this._selectedY) {
      this.draw_line({
        x1: 0,
        x2: width,
        y1: this._selectedY,
        y2: this._selectedY,
        cairoContext,
        color: secondaryColor
      })
    }
  }

  _draw_user_lines ({ width, height, cairoContext, secondaryColor }) {
    this._userLines.forEach(userLine => {
      let { x1, x2, y1, y2 } = userLine

      x2 = isNullOrUndefined(x2) ? this._selectedX : x2
      y2 = isNullOrUndefined(y2) ? this._selectedY : y2

      if (!x2 || !y2) {
        return
      }

      this.draw_line({
        x1,
        x2,
        y1,
        y2,
        cairoContext,
        color: Cogl.Color.from_string('#ff0000ff')[1],
        lineWidth: 1.5
      })
    })
  }

  draw_line ({ x1, x2, y1, y2, cairoContext, color, dashed, lineWidth = 0.5 }) {
    cairoContext.setSourceRGBA(color.red, color.green, color.blue, 1);
    cairoContext.setLineWidth(lineWidth)

    if (dashed) {
      cairoContext.setDash([10, 5], 0)
    }

    cairoContext.moveTo(x1, y1)
    cairoContext.lineTo(x2, y2)
    cairoContext.stroke()
  }

  _transformSeriesData (data, width, height) {
    if (isNullOrEmpty(data)) {
      return []
    }

    const [minValueX, maxValueX] = this.getXRange(data)
    const [minValueY, maxValueY] = this.getYRange(data)

    return data.map(([x, y]) => [
      this.encodeValue(x, minValueX, maxValueX, 0, width),
      isNullOrUndefined(y) ? null : this.encodeValue(y, minValueY, maxValueY, 0, height)
    ])
  }

  _onClick (item, event) {
    if (isNullOrEmpty(this.data)) {
      return
    }

    // Check if the actor has been allocated before getting position
    if (!this._isReady()) {
      return
    }

    // first get position then
    // check if there is an open userline otherwise open one

    const [coordX, coordY] = event.get_coords()
    const [positionX, positionY] = item.get_transformed_position()

    const chartX = coordX - positionX
    const chartY = coordY - positionY

    const userLine = this._userLines.find(item => isNullOrUndefined(item.x2))

    if (userLine) {
      userLine.x2 = chartX
      userLine.y2 = chartY
    } else {
      this._userLines.push({
        x1: chartX,
        y1: chartY
      })
    }

    this.queue_repaint()
  }

  _onHover (item, event) {
    if (isNullOrEmpty(this.data)) {
      return
    }

    // Check if the actor has been allocated before getting position
    if (!this._isReady()) {
      return
    }

    // first get position
    // then convert the position data back to original x value (timestamp)
    // find by this timestamp the closest item in series data

    const [coordX, coordY] = event.get_coords()
    const [positionX, positionY] = item.get_transformed_position()

    const chartX = coordX - positionX
    const chartY = coordY - positionY

    const [minValueX, maxValueX] = this.getXRange()

    const hoveredValueX = this.decodeValue(chartX, minValueX, maxValueX, 0, this._surfaceWidth)
    const originalValueX = closest(this.data.filter(data => data[1] !== null).map(data => data[0]), hoveredValueX)

    const tsItem = this.data.find(data => data[0] === originalValueX)
    this.emit('chart-hover', tsItem[2] || tsItem[0], tsItem[1])

    this._selectedX = chartX
    this._selectedY = chartY

    this.queue_repaint()
  }

  _onLeave () {
    this._selectedX = null
    this._selectedY = null

    this.emit('chart-hover', null, null)

    // leave-event can fire while the chart is being replaced/destroyed (range switch),
    // queueing a repaint on an actor without allocation makes Clutter warn
    if (!this._isReady()) {
      return
    }

    this.queue_repaint()
  }

  getXRange (data) {
    data = data || this.data

    if (!data) {
      return
    }

    const minValueX = this.x1 || data[0][0]
    const maxValueX = this.x2 || data[data.length - 1][0]

    return [minValueX, maxValueX]
  }

  getYRange (data) {
    data = data || this.data

    if (!data) {
      return
    }

    const yValues = [...this._additionalYData, ...data.map(item => item[1])]
        .filter(item => !isNullOrUndefined(item))
        .map(item => item)

    let minValueY = Math.min(...yValues)
    let maxValueY = Math.max(...yValues)

    // add small buffer
    const buffer = (maxValueY - minValueY) * 0.125
    minValueY -= buffer
    maxValueY += buffer

    return [minValueY, maxValueY]
  }

  removeTimeGaps (data, maxGapInMillis) {
    let totalTimeShiftMillis = 0

    if (!data || !maxGapInMillis) {
      return [data, totalTimeShiftMillis]
    }

    data = data.filter(item => !isNullOrUndefined(item[1]))

    let previousTimeSeriesItem = null

    const gapCleanedData = data.map(item => {
      if (!previousTimeSeriesItem) {
        previousTimeSeriesItem = item
        return item
      }

      const previousX = previousTimeSeriesItem[2] || previousTimeSeriesItem[0]
      const originalX = item[0]
      const originalY = item[1]

      const gapInMillis = originalX - previousX

      if (gapInMillis >= maxGapInMillis) {
        totalTimeShiftMillis += gapInMillis
      }

      const newItem = [originalX - totalTimeShiftMillis, originalY, originalX]

      previousTimeSeriesItem = newItem

      return newItem
    })

    return [gapCleanedData, totalTimeShiftMillis]
  }

  // thx: https://stackoverflow.com/a/5732390/3828502
  encodeValue (value, minValue, maxValue, encodeMin, encodeMax) {
    return encodeMin + ((encodeMax - encodeMin) / (maxValue - minValue)) * (value - minValue)
  }

  decodeValue (value, minValue, maxValue, encodeMin, encodeMax) {
    return minValue + ((maxValue - minValue) / (encodeMax - encodeMin)) * (value - encodeMin)
  }

})
