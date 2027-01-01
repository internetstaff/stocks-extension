import { Translations } from './translations.js'
import { TRANSACTION_TYPES } from './meta/generic.js'

const deepCopy = value => JSON.parse(JSON.stringify(value))

const pad = number => String(number).padStart(2, '0')

// Calendar day (YYYY-MM-DD) of a timestamp in the local timezone
export const localDay = timestamp => {
  const date = new Date(timestamp)

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// Calendar day of a stored transaction date. Dates are stored as local time
// (YYYY-MM-DDTHH:MM:SS) or as a plain YYYY-MM-DD, so the day is the leading part.
const transactionDay = date => String(date).slice(0, 10)

// Chronological by calendar day, buys before sells on the same day (so a sell can use any buy of its day), then by time
const compareTransactions = (a, b) => {
  const byDay = transactionDay(a.date).localeCompare(transactionDay(b.date))

  if (byDay) {
    return byDay
  }

  if (a.type !== b.type) {
    return a.type === TRANSACTION_TYPES.BUY ? -1 : b.type === TRANSACTION_TYPES.BUY ? 1 : 0
  }

  return a.date.localeCompare(b.date)
}

// Pure calculation, works on a deep copy of the given transactions and never mutates the input
export const calculateTransactions = (transactions, quoteSummary) => {
  const transactionsBySymbol = deepCopy(transactions || []).sort(compareTransactions)
  const sellTransactions = transactionsBySymbol.filter(item => item.type === TRANSACTION_TYPES.SELL)
  const buyTransactions = transactionsBySymbol.filter(item => item.type === TRANSACTION_TYPES.BUY)

  sellTransactions.every(sell => {
    let totalSellAmount = sell.amount

    buyTransactions.filter(item => transactionDay(item.date) <= transactionDay(sell.date)).every(buy => {
      const soldNow = Math.min(buy.amount - (buy.soldAmount || 0), totalSellAmount)

      buy.soldAmount = (buy.soldAmount || 0) + soldNow
      buy.realized = (buy.realized || 0) + (soldNow * (sell.price - buy.price))
      buy.realizedPercent = (buy.realized / (buy.soldAmount * buy.price)) * 100

      totalSellAmount -= soldNow

      return totalSellAmount // if nothing to sell left go to next sell transaction
    })

    sell.sold = sell.amount - totalSellAmount

    return true
  })

  let realized = null
  let allToday = null
  let allTotal = null
  let totalValue = null
  let totalCost = null
  let unrealizedCost = null
  const quoteDay = localDay(quoteSummary.Timestamp)
  // without a price the figures are unknown (NaN), null would count as a price of 0
  const close = quoteSummary.Close ?? NaN
  const previousClose = quoteSummary.PreviousClose ?? NaN

  buyTransactions.forEach(buy => {
    const restAmount = buy.amount - (buy.soldAmount || 0)

    buy.cost = buy.amount * buy.price

    if (!restAmount) {
      buy.today = null
      buy.todayPercent = null
      buy.total = null
      buy.totalPercent = null
    } else {
      buy.unrealizedCost = restAmount * buy.price
      buy.value = restAmount * close

      buy.total = restAmount * (close - buy.price)
      buy.totalPercent = (buy.total / buy.unrealizedCost) * 100

      // TODO: check if timestamp is right or if this should be market start or sth
      if (transactionDay(buy.date) === quoteDay) {
        buy.today = buy.total
        buy.todayPercent = buy.totalPercent
      } else {
        buy.today = buy.value - (restAmount * previousClose)  // restAmount * quoteSummary.Change
        buy.todayPercent = quoteSummary.ChangePercent
      }

      allToday += buy.today
      allTotal += buy.total
      totalValue += buy.value
      unrealizedCost += buy.unrealizedCost
    }

    totalCost += buy.cost

    if (buy.realized != null) {
      realized += buy.realized
    }
  })

  return {
    transactions: transactionsBySymbol.reverse(),
    today: allToday,
    todayPercent: allToday != null ? (allToday / (totalValue - allToday) * 100) : null,
    total: allTotal,
    totalPercent: allTotal != null ? (allTotal / unrealizedCost) * 100 : null,
    value: totalValue,
    cost: totalCost,
    unrealizedCost,
    realized,
    realizedPercent: realized != null ? (realized / (totalCost - unrealizedCost)) * 100 : null,
    alltime: allTotal != null ? realized + allTotal : null,
    alltimePercent: allTotal != null ? ((realized + allTotal) / totalCost) * 100 : null
  }
}

// Returns a new transactions object: { [portfolioId]: { [symbol]: [transaction] } }
export const upsertTransaction = (transactions, portfolioId, symbol, transaction, generateId) => {
  const result = deepCopy(transactions || {})
  const transactionsByPortfolio = result[portfolioId] || {}
  const transactionsBySymbol = transactionsByPortfolio[symbol] || []

  const updatedItem = {
    ...transaction,
    price: Number(transaction.price),
    amount: Number(transaction.amount),
  }

  if (transaction.id) {
    const index = transactionsBySymbol.findIndex(item => item.id === transaction.id)
    if (index >= 0) {
      transactionsBySymbol[index] = updatedItem
    }
  } else {
    updatedItem.id = generateId()
    transactionsBySymbol.push(updatedItem)
  }

  transactionsByPortfolio[symbol] = transactionsBySymbol
  result[portfolioId] = transactionsByPortfolio

  return result
}

export const removeTransaction = (transactions, portfolioId, symbol, transaction) => {
  const result = deepCopy(transactions || {})
  const transactionsByPortfolio = result[portfolioId] || {}
  const transactionsBySymbol = transactionsByPortfolio[symbol] || []

  transactionsByPortfolio[symbol] = transactionsBySymbol.filter(item => item.id !== transaction.id)
  result[portfolioId] = transactionsByPortfolio

  return result
}

// Strict number check: Number() rejects trailing garbage, unlike parseInt/parseFloat, but treats '' as 0
const isNumeric = value => String(value ?? '').trim() !== '' && Number.isFinite(Number(value))

export const validate = (transaction) => {
  if (!isNumeric(transaction.amount) || !Number.isInteger(Number(transaction.amount)) || Number(transaction.amount) <= 0) {
    return Translations.TRANSACTIONS.INVALID_AMOUNT
  }

  if (!isNumeric(transaction.price) || Number(transaction.price) < 0) {
    return Translations.TRANSACTIONS.INVALID_PRICE
  }

  const timestamp = Date.parse(transaction.date)

  if (isNaN(timestamp)) {
    return Translations.TRANSACTIONS.INVALID_DATE
  }
}
