// Builds "?a=1&b=2" from a params object. null, undefined and empty values are dropped (false and 0 are kept),
// booleans become 1/0 and names and values are URL encoded.
export const buildQueryString = params => {
  if (!params) {
    return ''
  }

  // filter items without value (but keep false and 0) & create pair list of paramName=paramValue
  const paramKeyValues = Object.keys(params).filter(paramName => params[paramName] != null && params[paramName] !== '').map(paramName => {
    let paramValue = params[paramName]

    if (typeof paramValue === 'boolean') {
      paramValue = paramValue ? 1 : 0
    }

    return `${encodeURIComponent(paramName)}=${encodeURIComponent(paramValue)}`
  })

  return `?${paramKeyValues.join('&')}`
}
