import { test, equal, deepEqual, ok, approx } from '../harness.js'
import { decodeValue, encodeValue, getXRange, getYRange, removeTimeGaps, shiftRangeEnd, transformSeriesData } from '../../stocks@infinicode.de/lib/chartMath.js'

const data = [[1000, 10], [2000, 20], [3000, 15]]

test('getXRange uses first and last x', () => {
  deepEqual(getXRange(data), [1000, 3000])
})

test('getXRange x1/x2 override the data bounds', () => {
  deepEqual(getXRange(data, 500, 4000), [500, 4000])
  deepEqual(getXRange(data, undefined, 4000), [1000, 4000])
})

test('getXRange honors x1 and x2 of zero', () => {
  deepEqual(getXRange(data, 0, 0), [0, 0])
  deepEqual(getXRange([[-5, 1], [5, 2]], 0), [0, 5])
})

test('getXRange without data is undefined', () => {
  equal(getXRange(null), undefined)
})

test('getYRange adds a 12.5% buffer on both sides', () => {
  const [min, max] = getYRange(data)
  approx(min, 10 - 1.25)
  approx(max, 20 + 1.25)
})

test('getYRange ignores null values and includes additional values', () => {
  const [min, max] = getYRange([[1, 10], [2, null], [3, 20]], [0, 40])
  approx(min, -5)
  approx(max, 45)
})

test('getYRange without data is undefined', () => {
  equal(getYRange(undefined), undefined)
})

test('getYRange pads a flat series so the range has a size', () => {
  for (const values of [[5, 5], [0, 0], [-3, -3], [7]]) {
    const [min, max] = getYRange(values.map((y, x) => [x, y]))
    ok(min < values[0] && values[0] < max, `${values} is inside its range`)
    approx((min + max) / 2, values[0])
  }
})

test('getYRange without any value still has a size', () => {
  const [min, max] = getYRange([[1, null]])
  ok(Number.isFinite(min) && Number.isFinite(max) && min < max)
})

test('encodeValue maps linearly into the target range', () => {
  equal(encodeValue(5, 0, 10, 0, 100), 50)
  equal(encodeValue(10, 0, 10, 20, 120), 120)
})

test('decodeValue round-trips encodeValue', () => {
  for (const value of [10, 37, 110]) {
    approx(decodeValue(encodeValue(value, 10, 110, 0, 400), 10, 110, 0, 400), value)
  }
})

test('encodeValue of a zero size range maps to the middle of the target range', () => {
  equal(encodeValue(5, 5, 5, 0, 100), 50)
})

test('removeTimeGaps without a max gap returns data untouched', () => {
  const result = removeTimeGaps(data, null)
  equal(result[0], data)
  equal(result[1], 0)
})

test('removeTimeGaps with null data returns null', () => {
  deepEqual(removeTimeGaps(null, 100), [null, 0])
})

test('removeTimeGaps closes gaps and keeps the original x as third item', () => {
  const series = [[1000, 1], [2000, 2], [10000, 3], [11000, 4]]
  const [cleaned, shift] = removeTimeGaps(series, 5000)
  equal(shift, 8000)
  deepEqual(cleaned, [[1000, 1], [2000, 2, 2000], [2000, 3, 10000], [3000, 4, 11000]])
})

test('removeTimeGaps closes a gap exactly equal to the max gap', () => {
  const [cleaned, shift] = removeTimeGaps([[1000, 1], [6000, 2]], 5000)
  equal(shift, 5000)
  deepEqual(cleaned, [[1000, 1], [1000, 2, 6000]])
  equal(removeTimeGaps([[1000, 1], [5999, 2]], 5000)[1], 0)
})

test('removeTimeGaps drops entries without a value', () => {
  const [cleaned, shift] = removeTimeGaps([[1000, 1], [2000, null], [3000, 3]], 5000)
  equal(shift, 0)
  deepEqual(cleaned.map(item => item[0]), [1000, 3000])
})

test('removeTimeGaps accumulates the shift over multiple gaps', () => {
  const [cleaned, shift] = removeTimeGaps([[0, 1], [10, 2], [20, 3]], 5)
  equal(shift, 20)
  deepEqual(cleaned.map(item => item[0]), [0, 0, 0])
})

test('removeTimeGaps does not mutate its input', () => {
  const series = [[1000, 1], [10000, 3]]
  removeTimeGaps(series, 5000)
  deepEqual(series, [[1000, 1], [10000, 3]])
})

test('transformSeriesData of empty data is empty', () => {
  deepEqual(transformSeriesData([], 100, 50), [])
  deepEqual(transformSeriesData(null, 100, 50), [])
})

test('transformSeriesData scales x over the width and y into the buffered range', () => {
  const result = transformSeriesData([[0, 0], [10, 10]], 100, 80)
  equal(result[0][0], 0)
  equal(result[1][0], 100)
  // y range is [-1.25, 11.25] => 0 maps to 1.25/12.5 of the height
  approx(result[0][1], 8)
  approx(result[1][1], 72)
})

test('transformSeriesData keeps null y values as null', () => {
  const result = transformSeriesData([[0, 1], [5, null], [10, 3]], 100, 50)
  equal(result[1][1], null)
  equal(result[1][0], 50)
})

test('transformSeriesData honours x1/x2 and additional y data', () => {
  const result = transformSeriesData([[60, 5]], 100, 100, { x1: 10, x2: 110, additionalYData: [0, 10] })
  equal(result[0][0], 50)
  approx(result[0][1], 50)
})

test('transformSeriesData of a single point or a flat series gives finite, centered coordinates', () => {
  const finite = result => result.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))

  const single = transformSeriesData([[1000, 42]], 100, 80)
  ok(finite(single), JSON.stringify(single))
  approx(single[0][1], 40)

  const flat = transformSeriesData([[0, 7], [10, 7], [20, 7]], 100, 80)
  ok(finite(flat), JSON.stringify(flat))
  deepEqual(flat.map(item => item[0]), [0, 50, 100])
  for (const [, y] of flat) approx(y, 40)

  const zero = transformSeriesData([[0, 0], [10, 0]], 100, 80)
  ok(finite(zero), JSON.stringify(zero))
})

test('shiftRangeEnd keeps a missing end unset so the x range falls back to the data', () => {
  equal(shiftRangeEnd(null, 0), null)
  equal(shiftRangeEnd(undefined, 500), null)
  equal(shiftRangeEnd(3000, 500), 2500)
  deepEqual(getXRange(data, null, shiftRangeEnd(null, 0)), [1000, 3000])
})
