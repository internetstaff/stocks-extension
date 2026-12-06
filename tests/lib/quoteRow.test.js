import { test, equal, deepEqual, ok } from '../harness.js'
import './setup.js'
import { buildRowModel, currencyPrefix, displayQuote, pillTint } from '../../stocks@infinicode.de/lib/quoteRow.js'

const quote = (overrides = {}) => ({
  Symbol: 'ABC', FullName: 'ABC Corp', CurrencySymbol: '$', MarketState: 'REGULAR',
  Close: 1234.5, PreviousClose: 1200, Change: 34.5, ChangePercent: 2.875,
  ...overrides
})

test('currencyPrefix attaches symbols and spaces alphabetic codes', () => {
  equal(currencyPrefix('$'), '$')
  equal(currencyPrefix('CHF'), 'CHF ')
  equal(currencyPrefix('GBp'), 'GBp ')
  equal(currencyPrefix(null), '')
  equal(currencyPrefix(''), '')
})

test('pillTint is flat for no or zero change', () => {
  const flat = pillTint(0)
  for (const value of [null, undefined, 'abc']) equal(pillTint(value), flat)
})

test('pillTint grows with the size of the move, symmetrically, up to a cap', () => {
  const flat = pillTint(0)
  const steps = [0.1, 1.5, 4].map(pillTint)
  ok(flat < steps[0] && steps[0] < steps[1] && steps[1] < steps[2], 'monotonic')
  equal(pillTint(1.5), pillTint(-1.5))
  equal(pillTint(100), pillTint(10000))
  equal(pillTint(-100), pillTint(100))
  ok(pillTint(100) >= steps[2], 'cap is the maximum')
})

test('buildRowModel for a rising quote', () => {
  const model = buildRowModel(quote())
  deepEqual({ ...model, tint: undefined }, {
    name: 'ABC Corp', symbol: 'ABC', error: null, price: '$1,234.50', change: '+$34.50', percent: '+2.88%',
    direction: 'up', tint: undefined, marketTag: null
  })
  ok(model.tint > pillTint(0), 'a rising quote is tinted stronger than a flat one')
})

test('buildRowModel for a falling quote', () => {
  const model = buildRowModel(quote({ Change: -2, ChangePercent: -1 }))
  equal(model.change, '−$2.00')
  equal(model.percent, '−1.00%')
  equal(model.direction, 'down')
})

test('buildRowModel for an unchanged quote is flat', () => {
  const model = buildRowModel(quote({ Change: 0, ChangePercent: 0 }))
  equal(model.change, '$0.00')
  equal(model.percent, '0.00%')
  equal(model.direction, 'flat')
  equal(model.tint, pillTint(0))
})

test('buildRowModel shows tiny changes with four decimals', () => {
  equal(buildRowModel(quote({ Change: 0.0123, ChangePercent: 0.01 })).change, '+$0.0123')
  equal(buildRowModel(quote({ Change: -0.5, ChangePercent: -0.01 })).change, '−$0.50')
})

test('buildRowModel uses the symbol when there is no name', () => {
  equal(buildRowModel(quote({ FullName: null })).name, 'ABC')
})

test('buildRowModel with missing values shows placeholders', () => {
  const model = buildRowModel(quote({ Close: null, Change: undefined, ChangePercent: '' }))
  equal(model.price, '--')
  equal(model.change, '--')
  equal(model.percent, '--')
  equal(model.direction, 'flat')
})

test('buildRowModel with an error only carries name and error', () => {
  const model = buildRowModel(quote({ Error: 'Quote not found' }))
  equal(model.error, 'Quote not found')
  equal(model.price, '')
  equal(model.change, '')
  equal(model.percent, '')
})

test('buildRowModel falls back to the change when there is no percent', () => {
  const model = buildRowModel(quote({ ChangePercent: null, Change: -3 }))
  equal(model.direction, 'down')
  equal(model.percent, '--')
})

test('buildRowModel prefers the percent over the change when their signs disagree', () => {
  equal(buildRowModel(quote({ ChangePercent: 1, Change: -3 })).direction, 'up')
  equal(buildRowModel(quote({ ChangePercent: -1, Change: 3 })).direction, 'down')
})

test('buildRowModel handles alphabetic currency codes', () => {
  equal(buildRowModel(quote({ CurrencySymbol: 'CHF' })).price, 'CHF 1,234.50')
})

const offMarket = {
  Close: 100, PreviousClose: 98, Change: 2, ChangePercent: 2.0408, MarketState: 'PRE',
  PreMarketPrice: 101, PreMarketChange: 1, PreMarketChangePercent: 1
}

test('displayQuote ignores off market data unless enabled', () => {
  deepEqual(displayQuote(offMarket, false), { price: 100, change: 2, changePercent: 2.0408, marketTag: null })
})

test('displayQuote shows pre-market with a tag', () => {
  deepEqual(displayQuote(offMarket, true), { price: 101, change: 1, changePercent: 1, marketTag: 'PRE' })
})

test('displayQuote rebases after-hours on the previous close and does not tag it', () => {
  const result = displayQuote({ ...offMarket, MarketState: 'POST', PostMarketPrice: 102 }, true)
  equal(result.price, 102)
  equal(result.change, 4)
  equal(Math.round(result.changePercent * 1000) / 1000, 4.082)
  equal(result.marketTag, null)
})

test('displayQuote after-hours falls back to close minus change as previous close', () => {
  const result = displayQuote({ Close: 100, Change: 2, MarketState: 'POST', PostMarketPrice: 99 }, true)
  equal(result.change, 1) // previous close 98
})

test('displayQuote after-hours without a post price uses the regular session', () => {
  deepEqual(displayQuote({ ...offMarket, MarketState: 'POST' }, true), { price: 100, change: 2, changePercent: 2.0408, marketTag: null })
})

test('displayQuote does not use off market data for the state without data', () => {
  equal(displayQuote({ ...offMarket, MarketState: 'PRE_WITHOUT_DATA' }, true).price, 100)
})

test('off market display with a post price but no previous close or change shows no NaN', () => {
  const sparse = { Symbol: 'ABC', CurrencySymbol: '$', Close: 100, PostMarketPrice: 102 }

  for (const MarketState of ['CLOSED', 'POSTPOST', 'POST']) {
    const model = buildRowModel({ ...sparse, MarketState }, true)
    // none of these can be re-based on a previous close, so the regular session is shown
    equal(model.price, '$100.00', MarketState)
    equal(model.change, '--', MarketState)
    equal(model.percent, '--', MarketState)
    equal(model.marketTag, null, MarketState)
    for (const text of [model.price, model.change, model.percent]) {
      ok(!/NaN|undefined|Infinity/.test(text), `${MarketState}: ${text}`)
    }
  }
})
