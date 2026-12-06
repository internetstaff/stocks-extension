import { fetch } from './fetch.js'
import { createNewsListFromYahooData } from '../lib/dto/newsList.js'
import { createQuoteHistoricalFromYahooData } from '../lib/dto/quoteHistorical.js'
import { createQuoteSummaryFromYahooData, createQuoteSummaryFromYahooQuoteListData } from '../lib/dto/quoteSummary.js'
import {
  COOKIE_URL, CRUMB_URL, META_LIFETIME_MILLIS, buildHistoricalRequest, buildNewsListRequest,
  buildQuoteListRequest, buildQuoteSummaryRequest, isMetaValid
} from '../lib/yahooRequests.js'

const ensurePrerequisites = async (settings, cancellable) => {
  const cachedMeta = settings.yahoo_meta || {}

  // Old code cached 429 text
  if (isMetaValid(cachedMeta, Date.now())) {
    return cachedMeta
  }

  const cookieResponse = await fetch({
    url: COOKIE_URL,
    cancellable
  })

  const cookie = cookieResponse.headers.get_one('set-cookie')

  const crumbResponse = await fetch({
    url: CRUMB_URL,
    cookies: [cookie],
    cancellable
  })

  const crumb = (crumbResponse?.ok && crumbResponse?.text()) ? crumbResponse?.text() : null
  const isValid = crumb != null && cookie != null && String(crumb).trim() !== '' && String(cookie).trim() !== ''
  const expiration = isValid ? Date.now() + META_LIFETIME_MILLIS : 0

  const newMetaData = {
    cookie,
    crumb,
    expiration,
    isValid
  }

  settings.yahoo_meta = newMetaData

  if (!isValid) {
    console.warn(`[YahooService] Failed to refresh yahoo_meta:  ${JSON.stringify(settings.yahoo_meta)}`)
  }

  return newMetaData
}

export const getQuoteList = async ({ symbolsWithFallbackName, settings, cancellable = null }) => {
  const yahooMeta = await ensurePrerequisites(settings, cancellable)

  if (!yahooMeta.isValid) {
    console.warn('[YahooService] Skipping get quote list: yahooMeta is invalid')
    return []
  }

  const { url, params: queryParameters } = buildQuoteListRequest({ symbols: symbolsWithFallbackName.map(item => item.symbol), crumb: yahooMeta.crumb })

  const response = await fetch({
    url,
    queryParameters,
    cookies: [yahooMeta.cookie],
    cancellable
  })

  const params = {
    symbolsWithFallbackName,
    quoteListData: response.json()
  }

  if (!response.ok) {
    params.error = `${response.statusText} - ${response.text()}`
  }

  return createQuoteSummaryFromYahooQuoteListData(params)
}

export const getQuoteSummary = async ({ symbol, settings, cancellable = null }) => {
  const yahooMeta = await ensurePrerequisites(settings, cancellable)
  if (!yahooMeta.isValid) {
    console.warn('[YahooService] Skipping get quote summary: yahooMeta is invalid')
    return {}
  }

  const { url, params: queryParameters } = buildQuoteSummaryRequest({ symbol, crumb: yahooMeta.crumb })

  const response = await fetch({
    url,
    queryParameters,
    cookies: [yahooMeta.cookie],
    cancellable
  })

  const params = {
    symbol,
    quoteData: response.json()
  }

  if (!response.ok) {
    params.error = `${response.statusText} - ${response.text()}`
  }

  return createQuoteSummaryFromYahooData(params)
}

export const getHistoricalQuotes = async ({ symbol, range = '1mo', includeTimestamps = true, settings, cancellable = null }) => {
  const yahooMeta = await ensurePrerequisites(settings, cancellable)
  if (!yahooMeta.isValid) {
    console.warn('[YahooService] Skipping get historical quotes: yahooMeta is invalid')
    return {}
  }

  const { url, params: queryParameters } = buildHistoricalRequest({ symbol, range, includeTimestamps, crumb: yahooMeta.crumb })
  const response = await fetch({
    url,
    queryParameters,
    cookies: [yahooMeta.cookie],
    cancellable
  })

  if (response.ok) {
    return createQuoteHistoricalFromYahooData(response.json())
  } else {
    return createQuoteHistoricalFromYahooData(null, `${response.statusText} - ${response.text()}`)
  }
}

export const getNewsList = async ({ symbol, settings, cancellable = null }) => {
  const yahooMeta = await ensurePrerequisites(settings, cancellable)
  if (!yahooMeta.isValid) {
    console.warn('[YahooService] Skipping get news list: yahooMeta is invalid')
    return {}
  }

  const { url, params: queryParameters } = buildNewsListRequest({ symbol, crumb: yahooMeta.crumb })

  const response = await fetch({
    url,
    queryParameters,
    cookies: [yahooMeta.cookie],
    cancellable
  })

  if (response.ok) {
    return createNewsListFromYahooData(response.text())
  } else {
    return createNewsListFromYahooData(null, `${response.statusText} - ${response.text()}`)
  }
}
