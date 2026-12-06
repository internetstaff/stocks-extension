import { test, equal } from '../harness.js'
import { buildQueryString } from '../../stocks@infinicode.de/lib/url.js'

test('buildQueryString drops null, undefined and empty values but keeps 0 and false', () => {
  equal(buildQueryString({ a: 'x', b: '', c: null, d: undefined }), '?a=x')
  equal(buildQueryString({ a: 0, b: false, c: 5 }), '?a=0&b=0&c=5')
})

test('buildQueryString writes booleans as 1 and 0', () => {
  equal(buildQueryString({ a: true, b: false }), '?a=1&b=0')
})

test('buildQueryString URL encodes names and values', () => {
  equal(buildQueryString({ q: 'a b&c=d', 'k y': 1 }), '?q=a%20b%26c%3Dd&k%20y=1')
  equal(buildQueryString({ symbols: 'AAPL,^GSPC,EURUSD=X' }), '?symbols=AAPL%2C%5EGSPC%2CEURUSD%3DX')
})

test('buildQueryString without params leaves a url unchanged', () => {
  const url = 'https://example.com/feed'
  equal(url + buildQueryString(null), url)
  equal(url + buildQueryString(undefined), url)
  // no pairs: at most a bare question mark is appended
  for (const params of [{}, { a: null, b: '' }]) {
    equal((url + buildQueryString(params)).includes('='), false)
  }
})
