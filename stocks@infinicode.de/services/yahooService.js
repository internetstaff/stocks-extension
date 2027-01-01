import { fetch } from './fetch.js'
import { cacheOrDefault, isNullOrUndefined, removeCache } from '../lib/data.js'
import { createNewsListFromYahooData } from '../lib/dto/newsList.js'
import { createQuoteHistoricalFromYahooData } from '../lib/dto/quoteHistorical.js'
import { QuoteSummary, createQuoteSummariesFromYahooData } from '../lib/dto/quoteSummary.js'
import { FINANCE_PROVIDER } from '../lib/meta/generic.js'
import { Translations } from '../lib/translations.js'
import {
  COOKIE_URL, CRUMB_URL, META_LIFETIME_MILLIS, buildHistoricalRequest, buildNewsListRequest, buildQuoteListRequest, isMetaValid
} from '../lib/yahooRequests.js'

const NEWS_CACHE_MILLIS = 15 * 60 * 1000

// Symbols stored by old versions can still belong to a provider that was removed
const isYahoo = provider => provider === FINANCE_PROVIDER.YAHOO

const ensurePrerequisites = async ({ settings, cancellable, request }) => {
  const cachedMeta = settings.yahoo_meta || {}

  // Old code cached 429 text
  if (isMetaValid(cachedMeta, Date.now())) {
    return cachedMeta
  }

  const cookieResponse = await request({
    url: COOKIE_URL,
    cancellable
  })

  const cookie = cookieResponse.headers.get_one('set-cookie')

  // without a cookie (e.g. offline) there is no point in asking for a crumb
  const crumbResponse = cookie ? await request({
    url: CRUMB_URL,
    cookies: [cookie],
    cancellable
  }) : null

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

// Sends an authenticated request, resolves to null when Yahoo does not let us in
const requestYahoo = async (buildRequest, { settings, cancellable, request }) => {
  const { isValid, cookie, crumb } = await ensurePrerequisites({ settings, cancellable, request })

  if (!isValid) {
    console.warn('[YahooService] Skipping request: yahooMeta is invalid')
    return null
  }

  const { url, params } = buildRequest(crumb)

  return request({ url, queryParameters: params, cookies: [cookie], cancellable })
}

const errorOf = response => {
  if (!response) {
    return Translations.ERROR_LOADING_DATA
  }

  return response.ok ? undefined : `${response.statusText} - ${response.text()}`
}

// One quote per symbol, they carry the error when loading failed
const requestQuotes = async (symbols, context) => {
  const response = await requestYahoo(crumb => buildQuoteListRequest({ symbols: symbols.map(item => item.symbol), crumb }), context)

  return createQuoteSummariesFromYahooData({
    symbols,
    quoteListData: response?.json(),
    useProviderNames: context.settings.use_provider_instrument_names,
    error: errorOf(response)
  })
}

// symbols are the stored items ({ symbol, name, provider })
export const getQuoteList = ({ symbols, settings, cancellable = null, request = fetch }) => {
  const cacheKey = `summary_list_${settings.use_provider_instrument_names}_${JSON.stringify(symbols.map(({ symbol, name, provider }) => [symbol, name, provider]))}`

  return cacheOrDefault(cacheKey, async () => {
    const yahooSymbols = symbols.filter(item => isYahoo(item.provider))
    const yahooQuotes = yahooSymbols.length ? await requestQuotes(yahooSymbols, { settings, cancellable, request }) : []

    return symbols.map(({ symbol, name, provider }) => isYahoo(provider)
      ? yahooQuotes.shift()
      : new QuoteSummary(symbol, provider, name, Translations.INVALID_PROVIDER))
  })
}

export const getQuoteSummary = ({ symbol, provider, fallbackName, settings, cancellable = null, request = fetch }) => {
  return cacheOrDefault(`summary_${settings.use_provider_instrument_names}_${symbol}_${provider}`, async () => {
    if (!isYahoo(provider)) {
      return new QuoteSummary(symbol, provider, fallbackName, Translations.INVALID_PROVIDER)
    }

    const [quote] = await requestQuotes([{ symbol, name: fallbackName }], { settings, cancellable, request })

    // Yahoo leaves unknown symbols out of its answer instead of reporting an error
    if (isNullOrUndefined(quote.Close)) {
      quote.Error ??= Translations.ERROR_LOADING_DATA
    }

    return quote
  })
}

export const getHistoricalQuotes = ({ symbol, provider, range, settings, cancellable = null, request = fetch }) => {
  return cacheOrDefault(`chart_${symbol}_${provider}_${range}`, async () => {
    if (!isYahoo(provider)) {
      return createQuoteHistoricalFromYahooData(null, Translations.INVALID_PROVIDER)
    }

    const response = await requestYahoo(crumb => buildHistoricalRequest({ symbol, range, crumb }), { settings, cancellable, request })

    return createQuoteHistoricalFromYahooData(response?.ok ? response.json() : null, errorOf(response))
  })
}

export const getNewsList = async ({ symbol, provider, settings, cancellable = null, request = fetch }) => {
  const cacheKey = `news_${provider}_${symbol}`

  const newsList = await cacheOrDefault(cacheKey, async () => {
    if (!isYahoo(provider)) {
      return createNewsListFromYahooData(null, Translations.INVALID_PROVIDER)
    }

    const response = await requestYahoo(crumb => buildNewsListRequest({ symbol, crumb }), { settings, cancellable, request })

    return createNewsListFromYahooData(response?.ok ? response.text() : null, errorOf(response))
  }, NEWS_CACHE_MILLIS)

  // news is cached for long, so a failed load must not be
  if (newsList.Error) {
    removeCache(cacheKey, false)
  }

  return newsList
}
