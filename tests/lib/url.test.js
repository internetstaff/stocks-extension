import { test, equal } from '../harness.js'
import { buildQueryString } from '../../stocks@infinicode.de/lib/url.js'

test('buildQueryString joins key value pairs', () => {
  equal(buildQueryString({ a: 'x', b: 'y' }), '?a=x&b=y')
})

test('buildQueryString of nothing is an empty string', () => {
  equal(buildQueryString(null), '')
  equal(buildQueryString(undefined), '')
})

test('buildQueryString of an empty object is a bare question mark', () => {
  equal(buildQueryString({}), '?')
})

test('buildQueryString drops empty values', () => {
  equal(buildQueryString({ a: 'x', b: '', c: null, d: undefined }), '?a=x')
})

test('buildQueryString writes true as 1', () => {
  equal(buildQueryString({ a: true }), '?a=1')
})

test('buildQueryString keeps numbers', () => {
  equal(buildQueryString({ a: 5 }), '?a=5')
})

test('buildQueryString keeps false as 0', () => {
  equal(buildQueryString({ a: false }), '?a=0')
})

test('buildQueryString keeps the number 0', () => {
  equal(buildQueryString({ a: 0 }), '?a=0')
})

test('buildQueryString URL encodes names and values', () => {
  equal(buildQueryString({ q: 'a b&c=d' }), '?q=a%20b%26c%3Dd')
})

test('buildQueryString encodes commas and carets in symbol lists', () => {
  equal(buildQueryString({ symbols: 'AAPL,^GSPC,EURUSD=X' }), '?symbols=AAPL%2C%5EGSPC%2CEURUSD%3DX')
})
