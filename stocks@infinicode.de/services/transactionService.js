import Gio from 'gi://Gio'

import { calculateTransactions, removeTransaction, upsertTransaction, validate } from '../lib/transactions.js'

export { validate }

export const loadCalculatedTransactionsForSymbol = ({ portfolioId, quoteSummary, settings }) => {
  return calculateTransactions((settings.transactions[portfolioId] || {})[quoteSummary.Symbol], quoteSummary)
}

export const save = ({ portfolioId, symbol, transaction, settings, generateId = Gio.dbus_generate_guid }) => {
  settings.transactions = upsertTransaction(settings.transactions, portfolioId, symbol, transaction, generateId)
}

export const remove = ({ portfolioId, symbol, transaction, settings }) => {
  settings.transactions = removeTransaction(settings.transactions, portfolioId, symbol, transaction)
}
