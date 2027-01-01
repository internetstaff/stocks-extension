import { test, equal, deepEqual, ok, withSilencedConsole } from '../harness.js'
import '../lib/setup.js'
import { clearCache, removeCache } from '../../stocks@infinicode.de/lib/data.js'
import { getHistoricalQuotes, getNewsList, getQuoteList, getQuoteSummary } from '../../stocks@infinicode.de/services/yahooService.js'

const validSettings = () => ({ yahoo_meta: { cookie: 'c', crumb: 'x', expiration: Date.now() + 1e6, isValid: true }, use_provider_instrument_names: true })

// A request stub that records its calls and answers all of them with the given response
const stub = response => {
  const calls = []
  const request = async params => {
    calls.push(params)
    return { ok: true, statusText: 'OK', text: () => '', json: () => null, ...response }
  }
  return { calls, request }
}

const quotes = (...result) => stub({ json: () => ({ quoteResponse: { result } }) })
// Yahoo sends a cookie but rejects the crumb request, e.g. with a 429
const failedAuthentication = () => ({ settings: { yahoo_meta: {} }, ...stub({ ok: false, headers: { get_one: () => 'cookie' } }) })

const AAPL = { symbol: 'AAPL', name: 'Apple', provider: 'yahoo' }

const testService = (name, fn) => test(name, () => {
  clearCache()
  return withSilencedConsole(fn)
})

testService('mixed providers keep their order and only Yahoo symbols are requested', async () => {
  const { request, calls } = quotes({ symbol: 'AAPL', regularMarketPrice: 10 })
  const result = await getQuoteList({ symbols: [{ symbol: 'OLD', name: 'Old', provider: 'eastmoney' }, AAPL], settings: validSettings(), request })
  deepEqual(result.map(quote => [quote.Symbol, quote.Provider, quote.Error ?? null]), [['OLD', 'eastmoney', 'Invalid Provider'], ['AAPL', 'yahoo', null]])
  equal(calls.length, 1)
  equal(calls[0].queryParameters.symbols, 'AAPL')
})

testService('only unsupported providers cause no request at all', async () => {
  const { request, calls } = quotes()
  const old = { symbol: 'OLD', provider: 'eastmoney', settings: validSettings(), request }
  equal((await getQuoteList({ ...old, symbols: [{ symbol: 'OLD', name: 'Old', provider: 'eastmoney' }] }))[0].Error, 'Invalid Provider')
  equal((await getQuoteSummary(old)).Error, 'Invalid Provider')
  equal((await getHistoricalQuotes({ ...old, range: '1d' })).Error, 'Invalid Provider')
  equal((await getNewsList(old)).Error, 'Invalid Provider')
  equal(calls.length, 0)
})

testService('names come from Yahoo unless the setting prefers the stored ones', async () => {
  const { request } = quotes({ symbol: 'AAPL', longName: 'Apple Inc.' })
  const settings = validSettings()
  const args = { symbols: [AAPL], symbol: 'AAPL', provider: 'yahoo', fallbackName: 'Apple', settings, request }
  equal((await getQuoteList(args))[0].FullName, 'Apple Inc.')
  equal((await getQuoteSummary(args)).FullName, 'Apple Inc.')
  settings.use_provider_instrument_names = false // takes effect without waiting for the cache
  equal((await getQuoteList(args))[0].FullName, 'Apple')
  equal((await getQuoteSummary(args)).FullName, 'Apple')
})

testService('an unknown symbol reports an error in the details', async () => {
  const { request } = quotes()
  const quote = await getQuoteSummary({ symbol: 'NOPE', provider: 'yahoo', fallbackName: 'Nope', settings: validSettings(), request })
  deepEqual([quote.Error, quote.FullName, quote.Symbol, quote.Provider], ['Could not load data', 'Nope', 'NOPE', 'yahoo'])
})

testService('failed authentication returns usable empty results', async () => {
  const args = { symbol: 'AAPL', provider: 'yahoo', ...failedAuthentication() }
  deepEqual((await getNewsList(args)).Items, [])
  deepEqual((await getHistoricalQuotes({ ...args, range: '1d' })).Data, [])
  const quote = await getQuoteSummary({ ...args, fallbackName: 'Apple' })
  deepEqual([quote.Error, quote.FullName, quote.Symbol, quote.Provider], ['Could not load data', 'Apple', 'AAPL', 'yahoo'])
  deepEqual((await getQuoteList({ ...args, symbols: [AAPL] })).map(item => [item.Symbol, item.FullName, item.Error]), [['AAPL', 'Apple', 'Could not load data']])
})

testService('news is cached, but a failed load is tried again', async () => {
  const args = { symbol: 'AAPL', provider: 'yahoo' }
  await getNewsList({ ...args, ...failedAuthentication() })
  const { request, calls } = stub({ text: () => '<rss><channel><item><title>One</title></item></channel></rss>' })
  const load = () => getNewsList({ ...args, settings: validSettings(), request })
  equal((await load()).Items.length, 1)
  equal((await load()).Items.length, 1)
  equal(calls.length, 1)
})

testService('a failed request is reported with its status', async () => {
  const { request } = stub({ ok: false, statusText: 'Too Many Requests', text: () => 'x' })
  const args = { symbol: 'AAPL', provider: 'yahoo', settings: validSettings(), request }
  equal((await getQuoteSummary(args)).Error, 'Too Many Requests - x')
  equal((await getHistoricalQuotes({ ...args, range: '1d' })).Error, 'Too Many Requests - x')
  equal((await getNewsList(args)).Error, 'Too Many Requests - x')
})

testService('without a cookie (offline) no crumb is requested and the quotes report the error', async () => {
  const { request, calls } = stub({ ok: false, headers: { get_one: () => null } })
  const result = await getQuoteList({ symbols: [AAPL], settings: { yahoo_meta: {} }, request })
  equal(result[0].Error, 'Could not load data')
  equal(calls.length, 1)
})

testService('every symbol gets its own quote, also around an unsupported one', async () => {
  const { request } = quotes({ symbol: 'MSFT', regularMarketPrice: 20 }, { symbol: 'AAPL', regularMarketPrice: 10 })
  const symbols = [AAPL, { symbol: 'OLD', name: 'Old', provider: 'eastmoney' }, { symbol: 'MSFT', name: 'Microsoft', provider: 'yahoo' }]
  const result = await getQuoteList({ symbols, settings: validSettings(), request })
  deepEqual(result.map(quote => [quote.Symbol, quote.Close]), [['AAPL', 10], ['OLD', null], ['MSFT', 20]])
})

testService('requests carry the cookie, crumb and cancellable', async () => {
  const { request, calls } = quotes()
  const cancellable = {}
  await getQuoteList({ symbols: [AAPL], settings: validSettings(), cancellable, request })
  deepEqual(calls[0].cookies, ['c'])
  equal(calls[0].queryParameters.crumb, 'x')
  ok(calls[0].cancellable === cancellable)
})

testService('quotes are cached per provider until the overview refresh clears them', async () => {
  const { request, calls } = quotes({ symbol: 'AAPL', regularMarketPrice: 10 })
  const load = async provider => (await getQuoteList({ symbols: [{ ...AAPL, provider }], settings: validSettings(), request }))[0].Error ?? null
  equal(await load('eastmoney'), 'Invalid Provider')
  equal(await load('yahoo'), null)
  await load('yahoo')
  equal(calls.length, 1)
  removeCache('summary_') // what the refresh button does
  await load('yahoo')
  equal(calls.length, 2)
})
