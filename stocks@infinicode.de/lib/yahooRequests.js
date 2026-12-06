import { INTERVAL_MAPPINGS } from './meta/yahoo.js'

export const COOKIE_URL = 'https://fc.yahoo.com/'
export const CRUMB_URL = 'https://query2.finance.yahoo.com/v1/test/getcrumb'

const API_ENDPOINT = 'https://query2.finance.yahoo.com'
const API_VERSION_SUMMARY = 'v10/finance'
const API_VERSION_CHART = 'v8/finance'
const API_VERSION_QUOTE_LIST = 'v7/finance'
const RSS_NEWS_ENDPOINT = 'https://feeds.finance.yahoo.com/rss/2.0/headline?s={SYMBOL}&region=US&lang=en-US'

export const META_LIFETIME_MILLIS = 30 * 24 * 60 * 60 * 1000

const defaultQueryParameters = {
  formatted: 'false',
  lang: 'en-US',
  region: 'US',
  crumb: '',
}

// Cached cookie/crumb are usable if not expired and no (old) cached 429 text is stored as crumb
export const isMetaValid = (meta, now) => {
  const cachedMeta = meta || {}
  const expiration = cachedMeta.expiration || 0
  const crumbStr = (cachedMeta.crumb || '').toString()

  return (expiration > now) && (!crumbStr.toLowerCase().includes('too many requests'))
}

export const buildQuoteListRequest = ({ symbols, crumb }) => ({
  url: `${API_ENDPOINT}/${API_VERSION_QUOTE_LIST}/quote`,
  params: {
    ...defaultQueryParameters,
    crumb,
    fields: 'fields=currencySymbol,currency,fromCurrency,toCurrency,exchangeTimezoneName,exchangeTimezoneShortName,preMarketPrice,preMarketChange,preMarketChangePercent,gmtOffSetMilliseconds,regularMarketChange,regularMarketPreviousClose,regularMarketChangePercent,regularMarketVolume,regularMarketPrice,regularMarketTime,preMarketTime,postMarketTime,postMarketPrice,postMarketChange,postMarketChangePercent,exchangeName,longName,extendedMarketTime',
    symbols: symbols.join()
  }
})

export const buildQuoteSummaryRequest = ({ symbol, crumb }) => ({
  url: `${API_ENDPOINT}/${API_VERSION_SUMMARY}/quoteSummary/${symbol}`,
  params: {
    ...defaultQueryParameters,
    crumb,
    modules: 'price'
  }
})

export const buildHistoricalRequest = ({ symbol, range = '1mo', includeTimestamps = true, crumb }) => ({
  url: `${API_ENDPOINT}/${API_VERSION_CHART}/chart/${symbol}`,
  params: {
    ...defaultQueryParameters,
    crumb,
    range,
    includePrePost: false,
    interval: INTERVAL_MAPPINGS[range],
    includeTimestamps: includeTimestamps ? 'true' : 'false'
  }
})

export const buildNewsListRequest = ({ symbol, crumb }) => ({
  url: RSS_NEWS_ENDPOINT.replace('{SYMBOL}', symbol),
  params: {
    crumb
  }
})
