import { test, equal, deepEqual, ok, approx, withSilencedConsole } from '../harness.js'
import './setup.js'
import { loadFixtureJson, loadFixtureText } from '../fixtures.js'
import { createQuoteSummaryFromYahooData, createQuoteSummaryFromYahooQuoteListData } from '../../stocks@infinicode.de/lib/dto/quoteSummary.js'
import { createQuoteHistoricalFromYahooData } from '../../stocks@infinicode.de/lib/dto/quoteHistorical.js'
import { createNewsListFromYahooData } from '../../stocks@infinicode.de/lib/dto/newsList.js'

// quoteSummary

test('quoteSummary maps a real Yahoo price module', () => {
  const quote = createQuoteSummaryFromYahooData({ symbol: 'AAPL', quoteData: loadFixtureJson('yahoo/quoteSummary_AAPL.json') })
  equal(quote.Symbol, 'AAPL')
  equal(quote.Provider, 'yahoo')
  equal(quote.FullName, 'Apple Inc.')
  equal(quote.Close, 345.87)
  equal(quote.PreviousClose, 346.85)
  equal(quote.Open, 349.68)
  equal(quote.High, 350.9199)
  equal(quote.Low, 344.27)
  equal(quote.Volume, 33524654)
  equal(quote.Change, -0.980011)
  approx(quote.ChangePercent, -0.28254602, 1e-9) // fraction * 100
  equal(quote.Timestamp, 1796418001 * 1000)
  equal(quote.CurrencySymbol, '$')
  equal(quote.ExchangeName, 'NasdaqGS')
  equal(quote.MarketState, 'CLOSED')
  equal(quote.PostMarketPrice, 344.94)
  approx(quote.PostMarketChangePercent, -0.26888505, 1e-9)
  equal(quote.PostMarketTimestamp, 1796432300 * 1000)
  equal(quote.PreMarketPrice, undefined)
  equal(quote.PreMarketChangePercent, null)
  equal(quote.Error, undefined)
})

test('quoteSummary surfaces the Yahoo error description', () => {
  const quote = createQuoteSummaryFromYahooData({ symbol: 'NOPE_XYZ', quoteData: loadFixtureJson('yahoo/quoteSummary_error.json') })
  equal(quote.Error, 'Quote not found for symbol: NOPE_XYZ')
  equal(quote.Close, null)
  equal(quote.Symbol, 'NOPE_XYZ')
})

test('quoteSummary keeps the transport error when the body is missing', () => {
  const quote = createQuoteSummaryFromYahooData({ symbol: 'AAPL', quoteData: null, error: 'Forbidden - nope' })
  equal(quote.Error, 'Forbidden - nope')
  equal(quote.Close, null)
})

test('quoteSummary with an empty result does not throw', () => {
  const quote = createQuoteSummaryFromYahooData({ symbol: 'AAPL', quoteData: { quoteSummary: { result: [] } } })
  equal(quote.Close, undefined)
  equal(quote.CurrencySymbol, null)
})

const priceFixture = overrides => ({ quoteSummary: { result: [{ price: { regularMarketTime: 1000, regularMarketPrice: 10, ...overrides } }] } })

test('currency symbol falls back to the ISO code mapping or raw subunit code', () => {
  const symbolFor = overrides => createQuoteSummaryFromYahooData({ symbol: 'X', quoteData: priceFixture(overrides) }).CurrencySymbol
  equal(symbolFor({ currencySymbol: 'kr', currency: 'SEK' }), 'kr')
  equal(symbolFor({ currency: 'USD' }), '$')
  equal(symbolFor({ currency: 'GBp' }), 'GBp')
  equal(symbolFor({ currency: 'ILA' }), 'ILA')
  equal(symbolFor({}), null)
})

test('market state PRE needs a pre-market quote newer than the regular one', () => {
  const stateFor = overrides => createQuoteSummaryFromYahooData({ symbol: 'X', quoteData: priceFixture({ marketState: 'PRE', ...overrides }) }).MarketState
  equal(stateFor({ preMarketPrice: 11, preMarketTime: 2000 }), 'PRE')
  equal(stateFor({ preMarketPrice: 11, preMarketTime: 500 }), 'PRE_WITHOUT_DATA')
  equal(stateFor({}), 'PRE_WITHOUT_DATA')
})

test('market state POST needs a post-market quote newer than the regular one', () => {
  const stateFor = overrides => createQuoteSummaryFromYahooData({ symbol: 'X', quoteData: priceFixture({ marketState: 'POST', ...overrides }) }).MarketState
  equal(stateFor({ postMarketPrice: 9, postMarketTime: 2000 }), 'POST')
  equal(stateFor({ postMarketPrice: 9, postMarketTime: 500 }), 'POST_WITHOUT_DATA')
})

test('quoteSummary keeps a zero change and zero percent', () => {
  const quote = createQuoteSummaryFromYahooData({ symbol: 'X', quoteData: priceFixture({ regularMarketChange: 0, regularMarketChangePercent: 0 }) })
  equal(quote.Change, 0)
  equal(quote.ChangePercent, 0)
})

test('an off-market price without a timestamp is not trusted and the regular price is shown', () => {
  const stateFor = overrides => createQuoteSummaryFromYahooData({ symbol: 'X', quoteData: priceFixture(overrides) }).MarketState
  equal(stateFor({ marketState: 'PRE', preMarketPrice: 11 }), 'PRE_WITHOUT_DATA')
  equal(stateFor({ marketState: 'POST', postMarketPrice: 9 }), 'POST_WITHOUT_DATA')
})

// quote list

test('quote list maps each requested symbol from a real response', () => {
  const quotes = createQuoteSummaryFromYahooQuoteListData({
    symbolsWithFallbackName: [{ symbol: 'AAPL', fallbackName: 'Apple' }, { symbol: 'MSFT', fallbackName: 'Msft' }],
    quoteListData: loadFixtureJson('yahoo/quoteList_AAPL_MSFT.json')
  })
  equal(quotes.length, 2)
  equal(quotes[0].Symbol, 'AAPL')
  equal(quotes[0].FullName, 'Apple Inc.')
  equal(quotes[0].Close, 345.87)
  equal(quotes[1].Symbol, 'MSFT')
  equal(quotes[1].FullName, 'Microsoft Corporation')
  equal(quotes[1].Close, 450)
  approx(quotes[1].ChangePercent, -3.66295, 1e-9) // list API sends percent, summary API a fraction
  approx(quotes[1].PostMarketChangePercent, -0.7791341, 1e-9)
})

test('quote list keeps a zero change and zero percent', () => {
  const quotes = createQuoteSummaryFromYahooQuoteListData({
    symbolsWithFallbackName: [{ symbol: 'X', fallbackName: 'X' }],
    quoteListData: { quoteResponse: { result: [{ symbol: 'X', regularMarketPrice: 10, regularMarketChange: 0, regularMarketChangePercent: 0 }] } }
  })
  equal(quotes[0].Change, 0)
  equal(quotes[0].ChangePercent, 0)
})

test('quote list matches symbols case insensitively', () => {
  const quotes = createQuoteSummaryFromYahooQuoteListData({
    symbolsWithFallbackName: [{ symbol: 'aapl', fallbackName: 'Apple' }],
    quoteListData: loadFixtureJson('yahoo/quoteList_AAPL_MSFT.json')
  })
  equal(quotes[0].Close, 345.87)
  equal(quotes[0].Symbol, 'aapl')
})

test('quote list uses the fallback name for unknown symbols', () => {
  const quotes = createQuoteSummaryFromYahooQuoteListData({
    symbolsWithFallbackName: [{ symbol: 'NOPE_XYZ', fallbackName: 'My Fallback' }],
    quoteListData: loadFixtureJson('yahoo/quoteList_AAPL_MSFT.json')
  })
  equal(quotes[0].FullName, 'My Fallback')
  equal(quotes[0].Close, undefined)
})

test('quote list forceFallbackName overrides the Yahoo name', () => {
  const quotes = createQuoteSummaryFromYahooQuoteListData({
    symbolsWithFallbackName: [{ symbol: 'AAPL', fallbackName: 'Mine', forceFallbackName: true }],
    quoteListData: loadFixtureJson('yahoo/quoteList_AAPL_MSFT.json')
  })
  equal(quotes[0].FullName, 'Mine')
})

test('quote list with a failed request returns fallback quotes carrying the error', () => {
  const quotes = createQuoteSummaryFromYahooQuoteListData({
    symbolsWithFallbackName: [{ symbol: 'AAPL', fallbackName: 'Apple' }],
    quoteListData: null,
    error: 'Too Many Requests - x'
  })
  equal(quotes.length, 1)
  equal(quotes[0].Error, 'Too Many Requests - x')
  equal(quotes[0].FullName, 'Apple')
})

// historical

test('historical maps timestamps, closes and volumes of a daily chart', () => {
  const history = createQuoteHistoricalFromYahooData(loadFixtureJson('yahoo/chart_5d_AAPL.json'))
  equal(history.Data.length, 5)
  deepEqual(history.Data[0], [1796049000 * 1000, 354])
  equal(history.Data[4][1], 345.8699951171875)
  deepEqual(history.VolumeData[0], [1796049000 * 1000, 62214900])
  equal(history.MarketStart, null)
  ok(history.Error == null)
})

test('historical reads market start and end from the trading periods', () => {
  const history = createQuoteHistoricalFromYahooData(loadFixtureJson('yahoo/chart_1d_AAPL.json'))
  equal(history.Data.length, 12)
  equal(history.MarketStart, 1796394600 * 1000)
  equal(history.MarketEnd, 1796418000 * 1000)
})

test('historical keeps gaps (null closes) in place', () => {
  const history = createQuoteHistoricalFromYahooData(loadFixtureJson('yahoo/chart_1d_AAPL.json'))
  equal(history.Data[3][1], null)
  ok(history.Data[2][1] !== null)
})

test('historical error response gives empty data', () => {
  const history = createQuoteHistoricalFromYahooData(loadFixtureJson('yahoo/chart_error.json'), 'Not Found - x')
  deepEqual(history.Data, [])
  deepEqual(history.VolumeData, [])
  equal(history.Error, 'Not Found - x')
})

test('historical without quote data gives empty data instead of throwing', () => {
  const emptyResults = [
    { indicators: { quote: [] }, timestamp: [1000, 2000] },
    { indicators: {}, timestamp: [1000, 2000] },
    { timestamp: [1000, 2000] },
    { indicators: { quote: [{ close: [1, 2], volume: [3, 4] }] } },
    { indicators: { quote: [] }, meta: { tradingPeriods: [] } }
  ]
  for (const result of emptyResults) {
    const history = createQuoteHistoricalFromYahooData({ chart: { result: [result] } })
    deepEqual(history.Data, [], JSON.stringify(result))
    deepEqual(history.VolumeData, [], JSON.stringify(result))
  }
  deepEqual(createQuoteHistoricalFromYahooData({ chart: { result: [] } }).Data, [])
})

test('historical with null response keeps the error', () => {
  equal(createQuoteHistoricalFromYahooData(null, 'boom').Error, 'boom')
})

// news

test('news list parses the RSS feed', () => {
  const news = createNewsListFromYahooData(loadFixtureText('yahoo/news_AAPL.xml'))
  equal(news.Items.length, 3)
  equal(news.Items[0].Title, 'Microsoft Trades at 18x and Apple at 33x. Bloomberg Intelligence Says “the Delta Is Just Too Wide”')
  ok(news.Items[0].Link.includes('tikr.com'))
  ok(news.Items[0].Link.includes('&tlnk='), 'entities are unescaped')
  ok(news.Items[0].Description.startsWith('Key TakeawaysMicrosoft'))
  equal(news.Items[0].Date.toISOString(), '2026-12-06T16:36:52.000Z')
})

test('news list with unparsable input is empty', () => withSilencedConsole(() => {
  const news = createNewsListFromYahooData('not xml')
  deepEqual(news.Items, [])
}))

test('news list error from a failed request is kept (as yahooService calls it)', () => withSilencedConsole(() => {
  // call site: createNewsListFromYahooData(null, `${response.statusText} - ${response.text()}`)
  const news = createNewsListFromYahooData(null, 'Not Found - missing')
  equal(news.Error, 'Not Found - missing')
}))
