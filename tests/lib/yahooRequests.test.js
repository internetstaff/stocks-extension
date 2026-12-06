import { test, pending, equal, deepEqual, ok } from '../harness.js'
import {
  buildHistoricalRequest, buildNewsListRequest, buildQuoteListRequest, buildQuoteSummaryRequest, isMetaValid
} from '../../stocks@infinicode.de/lib/yahooRequests.js'
import { buildQueryString } from '../../stocks@infinicode.de/lib/url.js'

const DAY = 24 * 60 * 60 * 1000

test('quote summary request', () => {
  const { url, params } = buildQuoteSummaryRequest({ symbol: 'AAPL', crumb: 'CR' })
  equal(url, 'https://query2.finance.yahoo.com/v10/finance/quoteSummary/AAPL')
  deepEqual(params, { formatted: 'false', lang: 'en-US', region: 'US', crumb: 'CR', modules: 'price' })
})

test('quote list request joins symbols', () => {
  const { url, params } = buildQuoteListRequest({ symbols: ['AAPL', 'MSFT', '^GSPC'], crumb: 'CR' })
  equal(url, 'https://query2.finance.yahoo.com/v7/finance/quote')
  equal(params.symbols, 'AAPL,MSFT,^GSPC')
  equal(params.crumb, 'CR')
  equal(params.region, 'US')
})

test('quote list request asks for the fields the mapper reads', () => {
  const { params } = buildQuoteListRequest({ symbols: ['A'], crumb: 'CR' })
  for (const field of ['regularMarketPrice', 'regularMarketPreviousClose', 'preMarketPrice', 'postMarketPrice', 'longName', 'currencySymbol']) {
    ok(params.fields.includes(field), field)
  }
})

pending('quote list fields param has no doubled fields= prefix', 'fields value starts with "fields=" so the query contains fields=fields=...', () => {
  const { params } = buildQuoteListRequest({ symbols: ['A'], crumb: 'CR' })
  ok(!params.fields.startsWith('fields='), params.fields.slice(0, 20))
  ok(!buildQueryString(params).includes('fields=fields='))
})

test('historical request defaults to one month and maps the interval', () => {
  const { url, params } = buildHistoricalRequest({ symbol: 'AAPL', crumb: 'CR' })
  equal(url, 'https://query2.finance.yahoo.com/v8/finance/chart/AAPL')
  equal(params.range, '1mo')
  equal(params.interval, '5m')
  equal(params.includeTimestamps, 'true')
  equal(params.includePrePost, false)
})

test('historical request interval follows the range', () => {
  const intervalFor = range => buildHistoricalRequest({ symbol: 'A', range, crumb: 'c' }).params.interval
  equal(intervalFor('1d'), '1m')
  equal(intervalFor('5d'), '5m')
  equal(intervalFor('1y'), '1d')
  equal(intervalFor('max'), '1d')
})

test('historical request without timestamps', () => {
  equal(buildHistoricalRequest({ symbol: 'A', includeTimestamps: false, crumb: 'c' }).params.includeTimestamps, 'false')
})

test('news request fills the symbol into the rss url', () => {
  const { url, params } = buildNewsListRequest({ symbol: 'AAPL', crumb: 'CR' })
  equal(url, 'https://feeds.finance.yahoo.com/rss/2.0/headline?s=AAPL&region=US&lang=en-US')
  deepEqual(params, { crumb: 'CR' })
})

test('isMetaValid accepts unexpired meta', () => {
  ok(isMetaValid({ cookie: 'c', crumb: 'x', expiration: 2000 }, 1000))
})

test('isMetaValid rejects missing, empty or expired meta', () => {
  equal(isMetaValid(undefined, 1000), false)
  equal(isMetaValid({}, 1000), false)
  equal(isMetaValid({ crumb: 'x', expiration: 1000 }, 1000), false)
  equal(isMetaValid({ crumb: 'x', expiration: 10 * DAY }, 11 * DAY), false)
})

test('isMetaValid rejects a cached "too many requests" crumb in any case', () => {
  equal(isMetaValid({ crumb: 'Too Many Requests', expiration: 2000 }, 1000), false)
  equal(isMetaValid({ crumb: 'Edge: too many requests. try later', expiration: 2000 }, 1000), false)
})

test('isMetaValid tolerates a non string crumb', () => {
  ok(isMetaValid({ crumb: 12345, expiration: 2000 }, 1000))
  ok(isMetaValid({ crumb: null, expiration: 2000 }, 1000))
})
