import { test, pending, equal } from '../harness.js'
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

pending('buildQueryString keeps false as 0', 'falsy filter drops false before the boolean mapping runs', () => {
  equal(buildQueryString({ a: false }), '?a=0')
})

pending('buildQueryString keeps the number 0', 'falsy filter drops 0', () => {
  equal(buildQueryString({ a: 0 }), '?a=0')
})

pending('buildQueryString URL encodes names and values', 'values are concatenated verbatim', () => {
  equal(buildQueryString({ q: 'a b&c=d' }), '?q=a%20b%26c%3Dd')
})
