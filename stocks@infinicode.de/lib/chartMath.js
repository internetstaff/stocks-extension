import { isNullOrEmpty, isNullOrUndefined } from './data.js'

// x1/x2 override the first/last x value of the data when set
export const getXRange = (data, x1, x2) => {
  if (!data) {
    return
  }

  const minValueX = x1 ?? data[0][0]
  const maxValueX = x2 ?? data[data.length - 1][0]

  return [minValueX, maxValueX]
}

// null - 0 is 0, which getXRange would take as a real end; long ranges have no market end
export const shiftRangeEnd = (end, shiftMillis) => isNullOrUndefined(end) ? null : end - shiftMillis

export const getYRange = (data, additionalYData = []) => {
  if (!data) {
    return
  }

  const yValues = [...additionalYData, ...data.map(item => item[1])]
    .filter(item => !isNullOrUndefined(item))
    .map(item => item)

  if (!yValues.length) {
    return [0, 1]
  }

  let minValueY = Math.min(...yValues)
  let maxValueY = Math.max(...yValues)

  // add small buffer; a flat series gets one relative to its value (or 1 at zero) so the line is drawn centered
  const buffer = maxValueY === minValueY ? Math.abs(minValueY) * 0.125 || 1 : (maxValueY - minValueY) * 0.125
  minValueY -= buffer
  maxValueY += buffer

  return [minValueY, maxValueY]
}

export const removeTimeGaps = (data, maxGapInMillis) => {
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
export const encodeValue = (value, minValue, maxValue, encodeMin, encodeMax) => {
  // a zero size source range (e.g. a single data point on the x axis) maps to the middle instead of dividing by zero
  if (maxValue === minValue) {
    return (encodeMin + encodeMax) / 2
  }

  return encodeMin + ((encodeMax - encodeMin) / (maxValue - minValue)) * (value - minValue)
}

export const decodeValue = (value, minValue, maxValue, encodeMin, encodeMax) => {
  return minValue + ((maxValue - minValue) / (encodeMax - encodeMin)) * (value - encodeMin)
}

// Maps [[x, y]] data to canvas coordinates; ranges are taken from rangeData (x1/x2/additionalYData as in the chart)
export const transformSeriesData = (data, width, height, { x1, x2, additionalYData } = {}) => {
  if (isNullOrEmpty(data)) {
    return []
  }

  const [minValueX, maxValueX] = getXRange(data, x1, x2)
  const [minValueY, maxValueY] = getYRange(data, additionalYData)

  return data.map(([x, y]) => [
    encodeValue(x, minValueX, maxValueX, 0, width),
    isNullOrUndefined(y) ? null : encodeValue(y, minValueY, maxValueY, 0, height)
  ])
}
