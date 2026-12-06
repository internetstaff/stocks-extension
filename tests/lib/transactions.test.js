import { test, equal, deepEqual, ok, approx } from '../harness.js'
import './setup.js'
import { calculateTransactions, upsertTransaction, removeTransaction, validate } from '../../stocks@infinicode.de/lib/transactions.js'
import { Translations } from '../../stocks@infinicode.de/lib/translations.js'

const buy = (id, date, amount, price) => ({ id, type: 'buy', date, amount, price })
const sell = (id, date, amount, price) => ({ id, type: 'sell', date, amount, price })

// quote timestamp is a different day than all transaction dates unless stated otherwise
const quote = (overrides = {}) => ({
  Symbol: 'ABC',
  Close: 120,
  PreviousClose: 110,
  Change: 10,
  ChangePercent: 9.0909,
  Timestamp: new Date(2025, 5, 15, 12).getTime(), // local noon, so the local day is the same in every timezone
  ...overrides
})

const byId = (result, id) => result.transactions.find(item => item.id === id)

test('no transactions yields null figures', () => {
  const result = calculateTransactions([], quote())
  deepEqual(result.transactions, [])
  equal(result.today, null)
  equal(result.total, null)
  equal(result.value, null)
  equal(result.cost, null)
  equal(result.realized, null)
  equal(result.alltime, null)
})

test('undefined transactions are treated as empty', () => {
  deepEqual(calculateTransactions(undefined, quote()).transactions, [])
})

test('single buy: value, cost, unrealized total', () => {
  const result = calculateTransactions([buy('b1', '2024-01-10', 10, 100)], quote())
  equal(result.value, 1200)
  equal(result.cost, 1000)
  equal(result.unrealizedCost, 1000)
  equal(result.total, 200)
  approx(result.totalPercent, 20)
  equal(result.realized, null)
  equal(result.realizedPercent, null)
  equal(result.alltime, 200)
  approx(result.alltimePercent, 20)
})

test('today change uses previous close for older buys', () => {
  const result = calculateTransactions([buy('b1', '2024-01-10', 10, 100)], quote())
  equal(result.today, 100) // 10 * (120 - 110)
  equal(byId(result, 'b1').today, 100)
  approx(byId(result, 'b1').todayPercent, 9.0909)
})

test('buy dated on the quote day counts the whole gain as today', () => {
  const result = calculateTransactions([buy('b1', '2025-06-15', 10, 100)], quote())
  equal(result.today, 200)
  equal(byId(result, 'b1').today, 200)
  approx(byId(result, 'b1').todayPercent, 20)
})

test('mixed old and same day buys sum today figures', () => {
  const result = calculateTransactions([buy('b1', '2024-01-10', 10, 100), buy('b2', '2025-06-15', 5, 118)], quote())
  equal(result.today, 100 + 10) // old: 10*(120-110); new: 5*(120-118)
  equal(result.total, 200 + 10)
  equal(result.value, 1800)
})

test('full sell realizes profit and leaves nothing unrealized', () => {
  const result = calculateTransactions([buy('b1', '2024-01-10', 10, 100), sell('s1', '2024-06-01', 10, 130)], quote())
  const b1 = byId(result, 'b1')
  equal(b1.soldAmount, 10)
  equal(b1.realized, 300)
  approx(b1.realizedPercent, 30)
  equal(b1.total, null)
  equal(b1.today, null)
  equal(byId(result, 's1').sold, 10)
  equal(result.realized, 300)
  equal(result.total, null)
  equal(result.alltime, null)
  equal(result.value, null)
  equal(result.cost, 1000)
  equal(result.unrealizedCost, null)
})

test('partial sell keeps remainder open', () => {
  const result = calculateTransactions([buy('b1', '2024-01-10', 10, 100), sell('s1', '2024-06-01', 4, 130)], quote())
  const b1 = byId(result, 'b1')
  equal(b1.soldAmount, 4)
  equal(b1.realized, 120)
  equal(b1.unrealizedCost, 600)
  equal(b1.value, 720)
  equal(b1.total, 120) // 6 * (120 - 100)
  equal(result.realized, 120)
  equal(result.alltime, 240)
  approx(result.alltimePercent, 24)
  approx(result.realizedPercent, 30) // 120 / (1000 - 600)
})

test('per-buy totalPercent after a partial sell is relative to the remaining cost', () => {
  const result = calculateTransactions([buy('b1', '2024-01-10', 10, 100), sell('s1', '2024-06-01', 4, 130)], quote())
  approx(byId(result, 'b1').totalPercent, 20) // 120 gain on the 600 still invested
  approx(result.totalPercent, 20)
})

test('sells are matched FIFO against the oldest buys', () => {
  const result = calculateTransactions([
    buy('b1', '2024-01-10', 5, 100),
    buy('b2', '2024-02-10', 5, 110),
    sell('s1', '2024-03-01', 7, 130)
  ], quote())
  const b1 = byId(result, 'b1')
  const b2 = byId(result, 'b2')
  equal(b1.soldAmount, 5)
  equal(b1.realized, 150)
  equal(b2.soldAmount, 2)
  equal(b2.realized, 40)
  equal(byId(result, 's1').sold, 7)
  equal(result.realized, 190)
  equal(b2.unrealizedCost, 330)
})

test('input order does not matter, matching is by date', () => {
  const ordered = calculateTransactions([
    buy('b1', '2024-01-10', 5, 100), buy('b2', '2024-02-10', 5, 110), sell('s1', '2024-03-01', 7, 130)
  ], quote())
  const shuffled = calculateTransactions([
    sell('s1', '2024-03-01', 7, 130), buy('b2', '2024-02-10', 5, 110), buy('b1', '2024-01-10', 5, 100)
  ], quote())
  deepEqual(shuffled, ordered)
})

test('result transactions are newest first', () => {
  const result = calculateTransactions([buy('b1', '2024-01-10', 1, 1), buy('b2', '2024-02-10', 1, 1), sell('s1', '2024-03-01', 1, 1)], quote())
  deepEqual(result.transactions.map(item => item.id), ['s1', 'b2', 'b1'])
})

test('multiple sells consume buys in sequence', () => {
  const result = calculateTransactions([
    buy('b1', '2024-01-10', 10, 100),
    sell('s1', '2024-02-01', 3, 110),
    sell('s2', '2024-03-01', 4, 120)
  ], quote())
  const b1 = byId(result, 'b1')
  equal(b1.soldAmount, 7)
  equal(b1.realized, 30 + 80)
  equal(byId(result, 's1').sold, 3)
  equal(byId(result, 's2').sold, 4)
  equal(b1.unrealizedCost, 300)
})

test('sell only matches buys on or before the sell date', () => {
  const result = calculateTransactions([
    buy('b1', '2024-03-10', 10, 100),
    sell('s1', '2024-03-01', 5, 130)
  ], quote())
  equal(byId(result, 's1').sold, 0)
  equal(byId(result, 'b1').soldAmount, undefined)
  equal(result.realized, null)
})

test('buy and sell on the same day are matched', () => {
  const result = calculateTransactions([buy('b1', '2024-03-01', 10, 100), sell('s1', '2024-03-01', 10, 101)], quote())
  equal(byId(result, 's1').sold, 10)
  equal(result.realized, 10)
})

test('sell without any prior buy is unassigned', () => {
  const result = calculateTransactions([sell('s1', '2024-03-01', 5, 130)], quote())
  equal(byId(result, 's1').sold, 0)
  equal(result.realized, null)
  equal(result.total, null)
  equal(result.cost, null)
})

test('sell larger than holdings only sells what is available', () => {
  const result = calculateTransactions([buy('b1', '2024-01-10', 4, 100), sell('s1', '2024-03-01', 10, 130)], quote())
  equal(byId(result, 's1').sold, 4)
  equal(byId(result, 'b1').realized, 120)
  equal(result.total, null)
})

test('realized loss is negative', () => {
  const result = calculateTransactions([buy('b1', '2024-01-10', 10, 100), sell('s1', '2024-03-01', 10, 80)], quote())
  equal(result.realized, -200)
  approx(byId(result, 'b1').realizedPercent, -20)
})

test('alltime combines realized and unrealized across buys', () => {
  const result = calculateTransactions([
    buy('b1', '2024-01-10', 10, 100),
    buy('b2', '2024-02-10', 10, 150),
    sell('s1', '2024-03-01', 10, 130),
    sell('s2', '2024-04-01', 5, 160)
  ], quote())
  // b1 fully sold: +300, b2 5 sold at 160: +50, b2 5 open: 5 * (120 - 150) = -150
  equal(result.realized, 350)
  equal(result.total, -150)
  equal(result.alltime, 200)
  equal(result.cost, 2500)
  approx(result.alltimePercent, 8)
})

test('does not mutate the input transactions', () => {
  const input = [buy('b1', '2024-01-10', 10, 100), sell('s1', '2024-06-01', 4, 130), buy('b0', '2023-01-01', 1, 1)]
  const snapshot = JSON.parse(JSON.stringify(input))
  const result = calculateTransactions(input, quote())
  deepEqual(input, snapshot)
  ok(result.transactions[0] !== input[1], 'result items are copies')
})

test('calling twice gives identical results', () => {
  const input = [buy('b1', '2024-01-10', 10, 100), sell('s1', '2024-06-01', 4, 130)]
  deepEqual(calculateTransactions(input, quote()), calculateTransactions(input, quote()))
})

test('todayPercent is relative to the previous value (today / (value - today))', () => {
  // value 1200, today +100 => yesterday value 1100 => +9.0909%
  const result = calculateTransactions([buy('b1', '2024-01-10', 10, 100)], quote())
  approx(result.todayPercent, 100 / 1100 * 100, 1e-6)
})

test('todayPercent for a falling price is relative to the previous value', () => {
  // value 1000 (10 * 100), previous close 110 => yesterday 1100, today -100 => -9.0909%
  const result = calculateTransactions([buy('b1', '2024-01-10', 10, 50)], quote({ Close: 100, PreviousClose: 110, Change: -10, ChangePercent: -9.0909 }))
  approx(result.todayPercent, -100 / 1100 * 100, 1e-6)
})

// persistence helpers
const ids = () => {
  let n = 0
  return () => `id${++n}`
}

test('upsert appends a new transaction with generated id and coerced numbers', () => {
  const result = upsertTransaction({}, 'p1', 'ABC', { type: 'buy', date: '2024-01-01', amount: '10', price: '12.5' }, ids())
  deepEqual(result, { p1: { ABC: [{ type: 'buy', date: '2024-01-01', amount: 10, price: 12.5, id: 'id1' }] } })
})

test('upsert keeps other portfolios and symbols', () => {
  const existing = { p1: { ABC: [buy('a', '2024-01-01', 1, 1)], XYZ: [buy('x', '2024-01-01', 1, 1)] }, p2: { ABC: [buy('c', '2024-01-01', 1, 1)] } }
  const result = upsertTransaction(existing, 'p1', 'ABC', buy(undefined, '2024-02-01', 2, 2), ids())
  equal(result.p1.ABC.length, 2)
  deepEqual(result.p1.XYZ, existing.p1.XYZ)
  deepEqual(result.p2, existing.p2)
})

test('upsert replaces an existing transaction by id', () => {
  const existing = { p1: { ABC: [buy('a', '2024-01-01', 1, 1), buy('b', '2024-01-02', 2, 2)] } }
  const result = upsertTransaction(existing, 'p1', 'ABC', { ...buy('b', '2024-01-05', '3', '4.5') }, () => 'unused')
  deepEqual(result.p1.ABC[1], buy('b', '2024-01-05', 3, 4.5))
  equal(result.p1.ABC.length, 2)
})

test('upsert with an unknown id changes nothing', () => {
  const existing = { p1: { ABC: [buy('a', '2024-01-01', 1, 1)] } }
  const result = upsertTransaction(existing, 'p1', 'ABC', buy('zzz', '2024-01-05', 3, 4), () => 'unused')
  deepEqual(result, existing)
})

test('upsert does not mutate its input', () => {
  const existing = { p1: { ABC: [buy('a', '2024-01-01', 1, 1)] } }
  const snapshot = JSON.parse(JSON.stringify(existing))
  upsertTransaction(existing, 'p1', 'ABC', buy(undefined, '2024-02-01', 2, 2), ids())
  upsertTransaction(existing, 'p1', 'ABC', buy('a', '2024-02-01', 2, 2), ids())
  deepEqual(existing, snapshot)
})

test('remove deletes by id only', () => {
  const existing = { p1: { ABC: [buy('a', '2024-01-01', 1, 1), buy('b', '2024-01-02', 1, 1)] }, p2: { ABC: [buy('a', '2024-01-01', 1, 1)] } }
  const snapshot = JSON.parse(JSON.stringify(existing))
  const result = removeTransaction(existing, 'p1', 'ABC', { id: 'a' })
  deepEqual(result.p1.ABC.map(item => item.id), ['b'])
  deepEqual(result.p2, existing.p2)
  deepEqual(existing, snapshot)
})

test('remove on an unknown portfolio yields an empty list', () => {
  deepEqual(removeTransaction({}, 'p1', 'ABC', { id: 'a' }), { p1: { ABC: [] } })
})

// validate
const valid = { amount: '10', price: '12.5', date: '2024-01-01' }

test('validate accepts a valid transaction', () => {
  equal(validate(valid), undefined)
  equal(validate({ amount: 10, price: 12.5, date: '2024-01-01' }), undefined)
})

test('validate rejects non numeric amount, price and date', () => {
  equal(validate({ ...valid, amount: 'abc' }), Translations.TRANSACTIONS.INVALID_AMOUNT)
  equal(validate({ ...valid, amount: '' }), Translations.TRANSACTIONS.INVALID_AMOUNT)
  equal(validate({ ...valid, price: 'abc' }), Translations.TRANSACTIONS.INVALID_PRICE)
  equal(validate({ ...valid, price: '' }), Translations.TRANSACTIONS.INVALID_PRICE)
  equal(validate({ ...valid, date: 'not a date' }), Translations.TRANSACTIONS.INVALID_DATE)
  equal(validate({ ...valid, date: undefined }), Translations.TRANSACTIONS.INVALID_DATE)
})

test('validate reports amount before price before date', () => {
  equal(validate({ amount: 'x', price: 'x', date: 'x' }), Translations.TRANSACTIONS.INVALID_AMOUNT)
  equal(validate({ amount: '1', price: 'x', date: 'x' }), Translations.TRANSACTIONS.INVALID_PRICE)
})

test('validate rejects amount with trailing garbage', () => {
  equal(validate({ ...valid, amount: '12abc' }), Translations.TRANSACTIONS.INVALID_AMOUNT)
})

test('validate rejects fractional amount (message says whole number)', () => {
  equal(validate({ ...valid, amount: '1.5' }), Translations.TRANSACTIONS.INVALID_AMOUNT)
})

test('validate rejects negative amount', () => {
  equal(validate({ ...valid, amount: '-3' }), Translations.TRANSACTIONS.INVALID_AMOUNT)
})

test('validate rejects price with trailing garbage', () => {
  equal(validate({ ...valid, price: '12abc' }), Translations.TRANSACTIONS.INVALID_PRICE)
})

test('validate rejects negative price', () => {
  equal(validate({ ...valid, price: '-1' }), Translations.TRANSACTIONS.INVALID_PRICE)
})

test('buy dated on the quote day counts as today for full local date-time strings', () => {
  const result = calculateTransactions([buy('b1', '2025-06-15T09:30:00', 10, 100)], quote())
  equal(byId(result, 'b1').today, 200)
})

test('quote timestamp near local midnight still matches the local day', () => {
  const late = quote({ Timestamp: new Date(2025, 5, 15, 23, 59, 30).getTime() })
  const early = quote({ Timestamp: new Date(2025, 5, 15, 0, 0, 30).getTime() })
  equal(calculateTransactions([buy('b1', '2025-06-15', 10, 100)], late).today, 200)
  equal(calculateTransactions([buy('b1', '2025-06-15', 10, 100)], early).today, 200)
  equal(calculateTransactions([buy('b1', '2025-06-14', 10, 100)], early).today, 100)
})

test('validate accepts zero price and whole number strings with whitespace', () => {
  equal(validate({ ...valid, price: '0' }), undefined)
  equal(validate({ ...valid, amount: ' 7 ' }), undefined)
})

test('validate rejects zero amount, infinity and non finite values', () => {
  equal(validate({ ...valid, amount: '0' }), Translations.TRANSACTIONS.INVALID_AMOUNT)
  equal(validate({ ...valid, amount: 'Infinity' }), Translations.TRANSACTIONS.INVALID_AMOUNT)
  equal(validate({ ...valid, price: 'Infinity' }), Translations.TRANSACTIONS.INVALID_PRICE)
  equal(validate({ ...valid, price: '1e3' }), undefined)
})

test('upsert stores exactly what validate accepts', () => {
  const result = upsertTransaction({}, 'p1', 'ABC', { type: 'buy', date: '2024-01-01', amount: '10', price: '0.5' }, ids())
  deepEqual(result.p1.ABC[0].amount, 10)
  deepEqual(result.p1.ABC[0].price, 0.5)
})
