import { test, equal, deepEqual } from '../harness.js'
import { SettingsHandler } from '../../stocks@infinicode.de/services/settings.js'

const setup = transactions => {
  const values = {}
  let writes = 0
  const handler = new SettingsHandler({
    get_string: key => values[key] ?? '',
    set_string: (key, value) => { values[key] = value; writes++ }
  })
  handler.transactions = transactions
  writes = 0
  return { handler, writes: () => writes }
}

test('removing the transactions of a symbol keeps the others', () => {
  const { handler } = setup({ p: { A: [1], B: [2] }, q: { A: [3] } })
  handler.removeTransactions('p', 'A')
  deepEqual(handler.transactions, { p: { B: [2] }, q: { A: [3] } })
})

test('removing the transactions of a portfolio keeps the other portfolios', () => {
  const { handler } = setup({ p: { A: [1] }, q: { A: [3] } })
  handler.removeTransactions('p')
  deepEqual(handler.transactions, { q: { A: [3] } })
})

test('nothing is written when there are no transactions to remove', () => {
  const { handler, writes } = setup({ p: { A: [1] } })
  handler.removeTransactions('x')
  handler.removeTransactions('x', 'A')
  handler.removeTransactions('p', 'B')
  equal(writes(), 0)
})
