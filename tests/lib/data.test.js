import GLib from 'gi://GLib'

import { test, equal, deepEqual, ok, approx, withSilencedConsole } from '../harness.js'
import './setup.js'
import {
  annualizedPercent, closest, decodeBase64JsonOrDefault, fallbackIfNaN, formatAmount, formatChange, formatDuration, formatMoney, formatPercent,
  getComplementaryColor, getStockColorStyleClass, roundOrDefault
} from '../../stocks@infinicode.de/lib/data.js'

// Number formatting depends on the locale: npm test runs with LC_ALL=C.UTF-8 (en-US style separators)

test('fallbackIfNaN', () => {
  equal(fallbackIfNaN(5), 5)
  equal(fallbackIfNaN(0), 0)
  equal(fallbackIfNaN(NaN), '--')
  equal(fallbackIfNaN(null), '--')
  equal(fallbackIfNaN(undefined, 'x'), 'x')
  equal(fallbackIfNaN('abc', null), null)
})

test('closest picks the nearest value, first one on ties', () => {
  equal(closest([1, 5, 10], 6), 5)
  equal(closest([1, 5, 10], 8), 10)
  equal(closest([1, 3], 2), 1)
  equal(closest([4], 100), 4)
})

test('roundOrDefault rounds to two decimals with separators', () => {
  equal(roundOrDefault(1234.567), '1,234.57')
  equal(roundOrDefault(0), '0.00')
  equal(roundOrDefault(5), '5.00')
  equal(roundOrDefault('12.3'), '12.30')
  equal(roundOrDefault(-1234.5), '-1,234.50')
  equal(roundOrDefault(2.25), '2.25')
})

test('roundOrDefault never prints negative zero', () => {
  equal(roundOrDefault(-0.001), '0.00')
  equal(roundOrDefault(-0), '0.00')
})

test('roundOrDefault falls back for missing and non finite values', () => {
  equal(roundOrDefault(null), '--')
  equal(roundOrDefault(undefined), '--')
  equal(roundOrDefault(NaN), '--')
  equal(roundOrDefault(Infinity), '--')
  equal(roundOrDefault('abc', 'n/a'), 'n/a')
})

test('formatMoney', () => {
  equal(formatMoney(1234.5, '$'), '$1,234.50')
  equal(formatMoney(-1234.5, '$'), '-$1,234.50')
  equal(formatMoney(12, 'CHF'), 'CHF 12.00')
  equal(formatMoney(12, null), '12.00')
  equal(formatMoney(0, '$'), '$0.00')
  equal(formatMoney(-0.001, '$'), '$0.00')
  equal(formatMoney(null, '$'), '--')
  equal(formatMoney(NaN, '$', 'n/a'), 'n/a')
})

test('formatChange has explicit signs and none for zero', () => {
  equal(formatChange(12400, '$'), '+$12,400.00')
  equal(formatChange(-3.5, '$'), '−$3.50') // U+2212 minus
  equal(formatChange(0, '$'), '$0.00')
  equal(formatChange(0.001, '$'), '$0.00')
  equal(formatChange(5, 'CHF'), '+CHF 5.00')
  equal(formatChange(null, '$'), '--')
  equal(formatChange(undefined, '$', 'x'), 'x')
})

test('formatPercent', () => {
  equal(formatPercent(0.333), '+0.33%')
  equal(formatPercent(-12.5), '−12.50%')
  equal(formatPercent(0), '0.00%')
  equal(formatPercent(null), '--')
  equal(formatPercent(NaN, 'n/a'), 'n/a')
})

test('formatAmount keeps fractional shares and fixes the grouping', () => {
  equal(formatAmount(1234), '1,234')
  equal(formatAmount(1.5), '1.5')
  equal(formatAmount(0.1234567), '0.123457')
  equal(formatAmount(null), '--')
  equal(formatAmount('abc', 'x'), 'x')
})

test('formatDuration in years and months', () => {
  const to = new Date(2026, 11, 6, 12) // local time, stored dates are local too
  equal(formatDuration('2020-09-06T00:00:00', to), '6y 3mo')
  equal(formatDuration('2020-12-06T00:00:00', to), '6y')
})

test('formatDuration in months and days', () => {
  const to = new Date(2026, 11, 6, 12) // local time, stored dates are local too
  equal(formatDuration('2026-05-01T00:00:00', to), '7mo')
  equal(formatDuration('2026-11-20T00:00:00', to), '16d')
  equal(formatDuration('2026-12-06T00:00:00', to), '0d')
})

test('formatDuration does not count a month that is not complete', () => {
  const to = new Date(2026, 11, 6, 12) // local time, stored dates are local too
  equal(formatDuration('2026-11-07T00:00:00', to), '29d')
  equal(formatDuration('2026-11-06T00:00:00', to), '1mo')
})

test('formatDuration is null for invalid or future dates', () => {
  const to = new Date(2026, 11, 6, 12) // local time, stored dates are local too
  equal(formatDuration('garbage', to), null)
  equal(formatDuration('2027-01-01T00:00:00', to), null)
})

test('annualizedPercent is the compound annual growth rate', () => {
  const YEAR = 365.25 * 24 * 60 * 60 * 1000 // the year length the code uses
  const to = new Date('2026-01-01T00:00:00Z')
  approx(annualizedPercent(200, 100, new Date(to - YEAR), to), 100, 1e-9)
  approx(annualizedPercent(400, 100, new Date(to - 2 * YEAR), to), 100, 1e-9)
})

test('annualizedPercent needs at least a year, positive value and cost', () => {
  const to = new Date('2026-01-01T00:00:00Z')
  equal(annualizedPercent(120, 100, '2025-06-01T00:00:00Z', to), null)
  equal(annualizedPercent(0, 100, '2020-01-01T00:00:00Z', to), null)
  equal(annualizedPercent(100, 0, '2020-01-01T00:00:00Z', to), null)
  equal(annualizedPercent(100, 100, 'garbage', to), null)
})

test('annualizedPercent can be negative', () => {
  const result = annualizedPercent(50, 100, '2016-01-01T00:00:00Z', new Date('2026-01-01T00:00:00Z'))
  ok(result < 0 && result > -10)
})

test('getStockColorStyleClass', () => {
  equal(getStockColorStyleClass(1), 'quote-positive')
  equal(getStockColorStyleClass(-0.01), 'quote-negative')
  equal(getStockColorStyleClass(0), 'quote-neutral')
  equal(getStockColorStyleClass(null), 'quote-neutral')
  equal(getStockColorStyleClass(undefined), 'quote-neutral')
})

test('getComplementaryColor inverts or picks black/white', () => {
  equal(getComplementaryColor('ffffff', false), '#000000')
  equal(getComplementaryColor('#102030', false), '#efdfcf')
  equal(getComplementaryColor('fff', true), '#000000')
  equal(getComplementaryColor('000000'), '#FFFFFF')
})

const encode = value => GLib.base64_encode(new TextEncoder().encode(JSON.stringify(value)))

test('decodeBase64JsonOrDefault decodes valid and non ascii data', () => {
  deepEqual(decodeBase64JsonOrDefault(encode({ a: [1, 2] }), {}), { a: [1, 2] })
  deepEqual(decodeBase64JsonOrDefault(encode({ name: 'Zürich §' }), {}), { name: 'Zürich §' })
})

test('decodeBase64JsonOrDefault falls back for empty input', () => {
  deepEqual(decodeBase64JsonOrDefault('', { d: 1 }), { d: 1 })
  deepEqual(decodeBase64JsonOrDefault(null, { d: 1 }), { d: 1 })
  deepEqual(decodeBase64JsonOrDefault(undefined, { d: 1 }), { d: 1 })
})

test('decodeBase64JsonOrDefault falls back for invalid json', () => withSilencedConsole(() => {
  deepEqual(decodeBase64JsonOrDefault(GLib.base64_encode(new TextEncoder().encode('not json')), { d: 1 }), { d: 1 })
}))

test('decodeBase64JsonOrDefault falls back for json that decodes to a falsy value', () => {
  deepEqual(decodeBase64JsonOrDefault(encode(null), { d: 1 }), { d: 1 })
  deepEqual(decodeBase64JsonOrDefault(encode(0), { d: 1 }), { d: 1 })
})
