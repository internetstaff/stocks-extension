import { test, equal, deepEqual } from '../harness.js'
import './setup.js'
import { TICKER_VARIATION, buildTickerModel, generateTickerInformation, getBatch, getBatchCount, getEnabledSymbols, shouldFetchQuotes } from '../../stocks@infinicode.de/lib/ticker.js'

const items = ['A', 'B', 'C', 'D', 'E']

test('getBatch returns the first batch', () => {
  deepEqual(getBatch(items, 0, 2), ['A', 'B'])
})

test('getBatch advances by index', () => {
  deepEqual(getBatch(items, 1, 2), ['C', 'D'])
  deepEqual(getBatch(items, 2, 2), ['E', 'A'])
})

test('getBatch wraps the index around', () => {
  deepEqual(getBatch(items, 3, 2), getBatch(items, 0, 2))
  deepEqual(getBatch(items, 4, 2), getBatch(items, 1, 2))
})

test('getBatch handles negative indices', () => {
  deepEqual(getBatch(items, -1, 2), getBatch(items, 2, 2))
})

test('getBatch pads by wrapping when amount exceeds the item count', () => {
  deepEqual(getBatch(['A', 'B'], 0, 3), ['A', 'B', 'A'])
})

test('getBatch of nothing is empty', () => {
  deepEqual(getBatch([], 0, 2), [])
  deepEqual(getBatch(null, 0, 2), [])
  deepEqual(getBatch(undefined, 0, 2), [])
})

test('getBatch with an amount below 1 shows one item instead of NaN', () => {
  const items = ['a', 'b', 'c']
  deepEqual(getBatch(items, 0, 0), ['a'])
  deepEqual(getBatch(items, 1, -2), ['b'])
  deepEqual(getBatch(items, 2, undefined), ['c'])
  equal(getBatchCount(3, 0), 3)
})

test('getBatchCount rounds up', () => {
  equal(getBatchCount(5, 2), 3)
  equal(getBatchCount(4, 2), 2)
  equal(getBatchCount(0, 2), 0)
})

test('getEnabledSymbols collects ticker symbols over all portfolios', () => {
  const portfolios = [
    { id: 'p1', symbols: [{ symbol: 'A', showInTicker: true }, { symbol: 'B', showInTicker: false }] },
    { id: 'p2', symbols: [{ symbol: 'C', showInTicker: true }, { symbol: 'A', showInTicker: true }] },
    { id: 'p3', symbols: [] }
  ]
  deepEqual(getEnabledSymbols(portfolios).map(item => item.symbol), ['A', 'C', 'A'])
})

test('getEnabledSymbols of no portfolios is empty', () => {
  deepEqual(getEnabledSymbols([]), [])
})

const quote = {
  Symbol: 'ABC', FullName: 'ABC Corp', CurrencySymbol: '$', MarketState: 'REGULAR',
  Close: 10, Change: 1, ChangePercent: 11.1,
  PreMarketPrice: 9, PreMarketChange: -1, PreMarketChangePercent: -10
}

test('generateTickerInformation uses the regular session', () => {
  deepEqual(generateTickerInformation(quote, false), {
    name: 'ABC Corp', currencySymbol: '$', price: 10, change: 1, changePercent: 11.1, marketTag: null, symbol: 'ABC'
  })
})

test('generateTickerInformation uses pre-market values and tag when enabled', () => {
  const info = generateTickerInformation({ ...quote, MarketState: 'PRE' }, true)
  equal(info.price, 9)
  equal(info.marketTag, 'PRE')
  equal(generateTickerInformation({ ...quote, MarketState: 'PRE' }, false).price, 10)
})

const MINUTE = 60 * 1000
const refreshIntervalMs = 15 * MINUTE

test('shouldFetchQuotes fetches when nothing was loaded yet', () => {
  equal(shouldFetchQuotes({ quoteSummaries: null, elapsedMs: 0, refreshIntervalMs }), true)
})

test('shouldFetchQuotes keeps loaded quotes for the refresh interval', () => {
  // a single unknown symbol without a price is not a failed fetch
  const quoteSummaries = [quote, { Symbol: 'UNKNOWN', Close: undefined }]
  equal(shouldFetchQuotes({ quoteSummaries, elapsedMs: 14 * MINUTE, refreshIntervalMs }), false)
  equal(shouldFetchQuotes({ quoteSummaries, elapsedMs: 15 * MINUTE, refreshIntervalMs }), true)
})

test('shouldFetchQuotes retries a failed fetch after a minute', () => {
  for (const quoteSummaries of [[], [{ Symbol: 'ABC', Close: null, Error: 'Unknown Error - ' }]]) {
    equal(shouldFetchQuotes({ quoteSummaries, elapsedMs: MINUTE - 1, refreshIntervalMs }), false)
    equal(shouldFetchQuotes({ quoteSummaries, elapsedMs: MINUTE, refreshIntervalMs }), true)
  }
})

const tickerQuote = { Symbol: 'AAPL', FullName: 'Apple Inc.', CurrencySymbol: '$', Close: 10, Change: -1.5, ChangePercent: -2 }

test('buildTickerModel keeps the text of each variation', () => {
  const model = variation => buildTickerModel(tickerQuote, variation, false)
  const regular = { styleClass: 'regular', twoLines: false, nested: true, name: 'Apple Inc.', price: '$10.00', change: '($-1.50 | -2.00%)', direction: -1.5, marketTag: null }

  deepEqual(model(TICKER_VARIATION.COMPACT), { ...regular, styleClass: 'compact', nested: false, change: '-1.50  -2.00%' })
  deepEqual(model(TICKER_VARIATION.REGULAR), regular)
  deepEqual(model(TICKER_VARIATION.TREMENDOUS), { ...regular, styleClass: 'tremendous', twoLines: true })
  deepEqual(model(TICKER_VARIATION.MINIMAL), { ...regular, styleClass: 'compact', nested: false, name: 'AAPL', change: null })
})

test('buildTickerModel falls back to regular and to a placeholder name', () => {
  const model = buildTickerModel({ ...tickerQuote, FullName: null }, 99, false)
  equal(model.styleClass, 'regular')
  equal(model.name, 'UNKNOWN')
})

test('buildTickerModel shows the pre-market quote with its tag only when enabled', () => {
  const quote = { ...tickerQuote, MarketState: 'PRE', PreMarketPrice: 11, PreMarketChange: 1, PreMarketChangePercent: 10 }
  const shown = buildTickerModel(quote, TICKER_VARIATION.COMPACT, true)
  deepEqual([shown.price, shown.change, shown.direction, shown.marketTag], ['$11.00', '1.00  10.00%', 1, 'PRE'])
  equal(buildTickerModel(quote, TICKER_VARIATION.COMPACT, false).marketTag, null)
})
