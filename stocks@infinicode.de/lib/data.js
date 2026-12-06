import GLib from 'gi://GLib'
import { currencyPrefix, signOf } from './quoteRow.js'
import { Translations } from './translations.js'
import { formatString } from './format.js'

let CACHE = {}
const CACHE_TIME = 10 * 1000

export const isNullOrUndefined = value => typeof value === 'undefined' || value === null
export const isNullOrEmpty = value => isNullOrUndefined(value) || value.length === 0
export const fallbackIfNaN = (value, fallback = '--') => typeof value === 'undefined' || value === null || isNaN(value) ? fallback : value

export const closest = (array, target) => array.reduce((prev, curr) => Math.abs(curr - target) < Math.abs(prev - target) ? curr : prev)

export const decodeBase64JsonOrDefault = (encodedJson, defaultValue) => {
  if (!encodedJson) {
    return defaultValue
  }

  try {
    const utf8decoder = new TextDecoder()
    const value = JSON.parse(utf8decoder.decode(GLib.base64_decode(encodedJson)))

    if (!value) {
      return defaultValue
    }

    return value
  } catch (e) {
    console.error(`failed to decode base64 json ${e}`)
    return defaultValue
  }
}

export const clearCache = () => {
  CACHE = {}
}

export const removeCache = (keyToDelete, startsWith = true) => {
  let keys = [keyToDelete]

  if (startsWith) {
    keys = Object.keys(CACHE).filter(key => key.startsWith(keyToDelete))
  }

  keys.forEach(key => delete CACHE[key])
}

export const cacheOrDefault = async (cacheKey, evaluator, cacheDuration = CACHE_TIME) => {
  const [timestamp, data] = CACHE[cacheKey] || []

  if (timestamp && data && timestamp + cacheDuration >= Date.now()) {
    return data
  }

  const freshData = await evaluator()

  CACHE[cacheKey] = [Date.now(), freshData]

  return freshData
}

export const getStockColorStyleClass = change => {
  let quoteColorStyleClass = 'quote-neutral'

  if (change) {
    if (change > 0.00) {
      quoteColorStyleClass = 'quote-positive'
    } else if (change < 0.00) {
      quoteColorStyleClass = 'quote-negative'
    }
  }

  return quoteColorStyleClass
}

export const getComplementaryColor = (hex, bw = true) => {
  const padZero = (str, len) => {
    len = len || 2
    const zeros = new Array(len).join('0')
    return (zeros + str).slice(-len)
  }

  if (hex.indexOf('#') === 0) {
    hex = hex.slice(1)
  }
  // convert 3-digit hex to 6-digits.
  if (hex.length === 3) {
    hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2]
  }
  if (hex.length !== 6) {
    throw new Error('Invalid HEX color.')
  }
  let r = parseInt(hex.slice(0, 2), 16),
    g = parseInt(hex.slice(2, 4), 16),
    b = parseInt(hex.slice(4, 6), 16)
  if (bw) {
    // http://stackoverflow.com/a/3943023/112731
    return (r * 0.299 + g * 0.587 + b * 0.114) > 186
      ? '#000000'
      : '#FFFFFF'
  }
  // invert color components
  r = (255 - r).toString(16)
  g = (255 - g).toString(16)
  b = (255 - b).toString(16)
  // pad each with zeros and return
  return '#' + padZero(r) + padZero(g) + padZero(b)
}

// Display-only: locale-formatted money with the currency symbol in front, e.g. "-$1,234.50" or "CHF 12.00"
export const formatMoney = (number, currencySymbol, defaultValue = '--') => {
  const formatted = roundOrDefault(Math.abs(Number(number)), null)

  if (isNullOrUndefined(number) || formatted === null) {
    return defaultValue
  }

  const sign = Number(number) < 0 && formatted !== roundOrDefault(0) ? '-' : ''

  return `${sign}${currencyPrefix(currencySymbol)}${formatted}`
}

// Display-only: signed change with the currency in front, e.g. "+$12,400.00" or "−$3.50"; zero has no sign
export const formatChange = (number, currencySymbol, defaultValue = '--') => {
  const formatted = roundOrDefault(isNullOrUndefined(number) ? null : Math.abs(Number(number)), null)

  if (formatted === null) {
    return defaultValue
  }

  const sign = formatted === roundOrDefault(0) ? '' : signOf(Number(number))

  return `${sign}${currencyPrefix(currencySymbol)}${formatted}`
}

// Display-only: signed percentage without a space, e.g. "+0.33%"; zero has no sign
export const formatPercent = (number, defaultValue = '--') => {
  const formatted = roundOrDefault(isNullOrUndefined(number) ? null : Math.abs(Number(number)), null)

  if (formatted === null) {
    return defaultValue
  }

  const sign = formatted === roundOrDefault(0) ? '' : signOf(Number(number))

  return `${sign}${formatted}%`
}

// Compact holding period, e.g. "55y 3mo", "7mo" or "12d"
export const formatDuration = (from, to = new Date()) => {
  const start = new Date(from)

  if (isNaN(start.getTime()) || start > to) {
    return null
  }

  const totalMonths = (to.getFullYear() - start.getFullYear()) * 12 + (to.getMonth() - start.getMonth()) - (to.getDate() < start.getDate() ? 1 : 0)
  const years = Math.floor(totalMonths / 12)
  const months = totalMonths % 12

  if (years > 0) {
    return months > 0
      ? `${formatString(Translations.TRANSACTIONS.DURATION_YEARS, years)} ${formatString(Translations.TRANSACTIONS.DURATION_MONTHS, months)}`
      : formatString(Translations.TRANSACTIONS.DURATION_YEARS, years)
  }

  if (months > 0) {
    return formatString(Translations.TRANSACTIONS.DURATION_MONTHS, months)
  }

  return formatString(Translations.TRANSACTIONS.DURATION_DAYS, Math.floor((to - start) / (24 * 60 * 60 * 1000)))
}

// Compound annual growth rate in percent, only meaningful once held for a year or more
export const annualizedPercent = (value, cost, from, to = new Date()) => {
  const years = (to - new Date(from)) / (365.25 * 24 * 60 * 60 * 1000)

  if (!(years >= 1) || !(value > 0) || !(cost > 0)) {
    return null
  }

  return (Math.pow(value / cost, 1 / years) - 1) * 100
}

// Display-only: locale-formatted share count, keeping fractional shares
export const formatAmount = (amount, defaultValue = '--') => {
  const number = Number(amount)

  return isNullOrUndefined(amount) || !Number.isFinite(number) ? defaultValue : number.toLocaleString(undefined, { maximumFractionDigits: 6 })
}

// Display-only: locale date without the time, e.g. "Aug 15, 1971"
export const formatDate = (date, defaultValue = '--') => {
  const parsed = new Date(date)

  return isNaN(parsed.getTime()) ? defaultValue : parsed.toLocaleDateString(undefined, { dateStyle: 'medium' })
}

// Display-only: locale date and time, e.g. "Dec 4, 2026, 1:59 PM"
export const formatDateTime = (date, defaultValue = '--') => {
  const parsed = new Date(date)

  return isNullOrUndefined(date) || isNaN(parsed.getTime()) ? defaultValue : parsed.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

// Display-only: rounds to 2 decimals and adds locale thousands separators, so never parse the result back into a number
export const roundOrDefault = (number, defaultValue = '--') => {
  if (isNullOrUndefined(number) || !Number.isFinite(Number(number))) {
    return defaultValue
  }

  // `|| 0` folds -0 into 0 so tiny negative values don't print as "-0.00"
  const rounded = (Math.round((Number(number) + Number.EPSILON) * 100) / 100) || 0

  return rounded.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
