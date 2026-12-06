import GLib from 'gi://GLib'

import { test, equal, deepEqual, ok } from '../harness.js'
import {
  convertOldSettingsFormat, createDefaultPortfolioData, createDefaultSymbolData, ensureHealthyStockItemStructure, isOldSettingsFormat, migratePortfolios, normalizePortfolios
} from '../../stocks@infinicode.de/lib/settingsData.js'
import { decodeBase64JsonOrDefault } from '../../stocks@infinicode.de/lib/data.js'

const encode = value => GLib.base64_encode(new TextEncoder().encode(JSON.stringify(value)))

test('isOldSettingsFormat needs both separators', () => {
  ok(isOldSettingsFormat('Apple-§§-AAPL-&&-Microsoft-§§-MSFT'))
  ok(isOldSettingsFormat('Apple-§§-AAPL-&&-'))
  equal(isOldSettingsFormat('Apple-§§-AAPL'), false)
  equal(isOldSettingsFormat('-&&-'), false)
  equal(isOldSettingsFormat('Apple-&&-Microsoft'), false)
  equal(isOldSettingsFormat(encode([])), false)
})

test('convertOldSettingsFormat converts name/symbol pairs', () => {
  deepEqual(convertOldSettingsFormat('Apple-§§-AAPL-&&-Microsoft-§§-MSFT'), [
    { name: 'Apple', symbol: 'AAPL', showInTicker: true, provider: 'yahoo' },
    { name: 'Microsoft', symbol: 'MSFT', showInTicker: true, provider: 'yahoo' }
  ])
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

test('migratePortfolios wraps the symbols into the default portfolio', () => {
  const symbols = [{ symbol: 'A' }]
  const result = migratePortfolios(symbols)
  equal(result.length, 1)
  equal(result[0].id, createDefaultPortfolioData()[0].id)
  equal(result[0].name, 'List 1')
  equal(result[0].symbols, symbols)
})

test('default data is not shared by reference', () => {
  const first = decodeBase64JsonOrDefault('', createDefaultSymbolData())
  first.push({ symbol: 'MUTATED' })
  first[0].symbol = 'CHANGED'
  const second = decodeBase64JsonOrDefault('', createDefaultSymbolData())
  equal(second.length, 1)
  equal(second[0].symbol, 'BABA')

  const defaults = createDefaultPortfolioData()[0].symbols
  ok(defaults.every(item => !Array.isArray(item)), 'portfolio symbols are a flat list')
  equal(defaults[0].provider, 'yahoo')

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

test('old format settings migrate end to end into a portfolio', () => {
  const raw = 'Apple-§§-AAPL-&&-Microsoft-§§-MSFT'
  ok(isOldSettingsFormat(raw))
  const [portfolio] = migratePortfolios(ensureHealthyStockItemStructure(convertOldSettingsFormat(raw)))
  equal(portfolio.id, createDefaultPortfolioData()[0].id)
  deepEqual(portfolio.symbols, [
    { name: 'Apple', symbol: 'AAPL', showInTicker: true, provider: 'yahoo' },
    { name: 'Microsoft', symbol: 'MSFT', showInTicker: true, provider: 'yahoo' }
  ])
})

test('old format settings with a trailing or empty entry do not create symbols without a symbol', () => {
  for (const raw of ['Apple-§§-AAPL-&&-', 'Apple-§§-AAPL-&&-Broken-&&-Microsoft-§§-MSFT']) {
    const symbols = ensureHealthyStockItemStructure(convertOldSettingsFormat(raw))
    ok(symbols.length > 0 && symbols.every(item => item.symbol), raw)
  }
  deepEqual(convertOldSettingsFormat('Apple-§§-AAPL-&&-').map(item => item.symbol), ['AAPL'])
})
