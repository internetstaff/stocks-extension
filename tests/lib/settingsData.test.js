import GLib from 'gi://GLib'

import { test, equal, deepEqual, ok } from '../harness.js'
import {
  STOCKS_PORTFOLIOS, STOCKS_SYMBOL_PAIRS, STOCKS_TRANSACTIONS,
  convertOldSettingsFormat, createDefaultPortfolioData, createDefaultSymbolData, ensureHealthyStockItemStructure, isOldSettingsFormat, migratePortfolios, normalizePortfolios
} from '../../stocks@infinicode.de/lib/settingsData.js'
import { decodeBase64JsonOrDefault } from '../../stocks@infinicode.de/lib/data.js'

const encode = value => GLib.base64_encode(new TextEncoder().encode(JSON.stringify(value)))

test('settings key names are stable', () => {
  equal(STOCKS_SYMBOL_PAIRS, 'symbol-pairs')
  equal(STOCKS_PORTFOLIOS, 'portfolios')
  equal(STOCKS_TRANSACTIONS, 'transactions')
})

test('decodeBase64JsonOrDefault decodes valid data', () => {
  deepEqual(decodeBase64JsonOrDefault(encode({ a: [1, 2] }), {}), { a: [1, 2] })
})

test('decodeBase64JsonOrDefault decodes non ascii data', () => {
  deepEqual(decodeBase64JsonOrDefault(encode({ name: 'Zürich §' }), {}), { name: 'Zürich §' })
})

test('decodeBase64JsonOrDefault falls back for empty input', () => {
  deepEqual(decodeBase64JsonOrDefault('', { d: 1 }), { d: 1 })
  deepEqual(decodeBase64JsonOrDefault(null, { d: 1 }), { d: 1 })
  deepEqual(decodeBase64JsonOrDefault(undefined, { d: 1 }), { d: 1 })
})

test('decodeBase64JsonOrDefault falls back for invalid json', () => {
  deepEqual(decodeBase64JsonOrDefault(GLib.base64_encode(new TextEncoder().encode('not json')), { d: 1 }), { d: 1 })
})

test('decodeBase64JsonOrDefault falls back for json that decodes to a falsy value', () => {
  deepEqual(decodeBase64JsonOrDefault(encode(null), { d: 1 }), { d: 1 })
  deepEqual(decodeBase64JsonOrDefault(encode(0), { d: 1 }), { d: 1 })
})

test('isOldSettingsFormat needs both separators', () => {
  ok(isOldSettingsFormat('Apple-§§-AAPL-&&-Microsoft-§§-MSFT'))
  ok(isOldSettingsFormat('Apple-§§-AAPL-&&-'))
  equal(isOldSettingsFormat('Apple-§§-AAPL'), false)
  equal(isOldSettingsFormat(encode([])), false)
})

test('convertOldSettingsFormat converts name/symbol pairs', () => {
  deepEqual(convertOldSettingsFormat('Apple-§§-AAPL-&&-Microsoft-§§-MSFT'), [
    { name: 'Apple', symbol: 'AAPL', showInTicker: true, provider: 'yahoo' },
    { name: 'Microsoft', symbol: 'MSFT', showInTicker: true, provider: 'yahoo' }
  ])
})

test('convertOldSettingsFormat yields undefined symbol for a pair without separator', () => {
  const [item] = convertOldSettingsFormat('Apple')
  equal(item.name, 'Apple')
  equal(item.symbol, undefined)
})

test('ensureHealthyStockItemStructure fills missing fields', () => {
  deepEqual(ensureHealthyStockItemStructure([{}]), [{ name: '', symbol: '', showInTicker: true, provider: 'yahoo' }])
})

test('ensureHealthyStockItemStructure keeps explicit values, including showInTicker false', () => {
  deepEqual(ensureHealthyStockItemStructure([{ name: 'A', symbol: 'A', showInTicker: false, provider: 'other' }]),
    [{ name: 'A', symbol: 'A', showInTicker: false, provider: 'other' }])
})

test('ensureHealthyStockItemStructure drops unknown fields', () => {
  deepEqual(Object.keys(ensureHealthyStockItemStructure([{ name: 'A', extra: 1 }])[0]).sort(), ['name', 'provider', 'showInTicker', 'symbol'])
})

test('default symbol data is a flat list of symbol items', () => {
  equal(createDefaultSymbolData().length, 1)
  equal(createDefaultSymbolData()[0].symbol, 'BABA')
  equal(createDefaultSymbolData()[0].provider, 'yahoo')
})

test('migratePortfolios wraps the symbols into the default portfolio', () => {
  const symbols = [{ symbol: 'A' }]
  const result = migratePortfolios(symbols)
  equal(result.length, 1)
  equal(result[0].id, createDefaultPortfolioData()[0].id)
  equal(result[0].name, 'List 1')
  equal(result[0].symbols, symbols)
})

test('default portfolio symbols are a flat list of symbol items', () => {
  const symbols = createDefaultPortfolioData()[0].symbols
  ok(symbols.every(item => !Array.isArray(item)), 'symbols contains an array')
  equal(symbols[0].symbol, 'BABA')
})

test('default data is not shared by reference', () => {
  const first = decodeBase64JsonOrDefault('', createDefaultSymbolData())
  first.push({ symbol: 'MUTATED' })
  first[0].symbol = 'CHANGED'
  const second = decodeBase64JsonOrDefault('', createDefaultSymbolData())
  equal(second.length, 1)
  equal(second[0].symbol, 'BABA')

  const portfolio = createDefaultPortfolioData()
  portfolio[0].symbols[0].symbol = 'CHANGED'
  equal(createDefaultPortfolioData()[0].symbols[0].symbol, 'BABA')
  ok(createDefaultPortfolioData()[0].symbols[0] !== createDefaultSymbolData()[0], 'portfolio does not share the symbol item')
})

test('normalizePortfolios flattens a symbol list nested by the old defaults', () => {
  const nested = [{ id: 'x', name: 'List 1', symbols: [[{ symbol: 'A' }, { symbol: 'B' }]] }]
  deepEqual(normalizePortfolios(nested), [{ id: 'x', name: 'List 1', symbols: [{ symbol: 'A' }, { symbol: 'B' }] }])
})

test('normalizePortfolios leaves healthy portfolios untouched', () => {
  const healthy = [{ id: 'x', name: 'List 1', symbols: [{ symbol: 'A' }] }, { id: 'y', name: 'Empty', symbols: [] }]
  deepEqual(normalizePortfolios(healthy), healthy)
})

test('normalizePortfolios tolerates non list input and missing symbols', () => {
  deepEqual(normalizePortfolios({}), {})
  deepEqual(normalizePortfolios([{ id: 'x' }]), [{ id: 'x' }])
})
