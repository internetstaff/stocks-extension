import Gio from 'gi://Gio'
import GLib from 'gi://GLib'
import Soup from 'gi://Soup'

import { buildQueryString } from '../lib/url.js'

const DEFAULT_TIME_OUT_IN_SECONDS = 10
const DEFAULT_CHROME_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'


// Shared by all requests, created on first use
let httpSession = null

const getSession = () => {
  httpSession ??= new Soup.Session({ timeout: DEFAULT_TIME_OUT_IN_SECONDS })

  return httpSession
}

// Aborts running requests, they reject as cancelled
export const closeSession = () => {
  httpSession?.abort()
  httpSession = null
}

// Requests are cancelled when the extension is disabled, that is not worth reporting
export const logUnlessCancelled = error => {
  if (!(error instanceof GLib.Error && error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))) {
    console.error(error)
  }
}

const Response = class {
  constructor (message, body) {
    this.message = message
    this.body = body

    if (message) {
      this.headers = message.response_headers
      this.url = message.get_uri().to_string()
      this.status = message.status_code
      this.statusText = Soup.Status.get_phrase(this.status)

      this.ok = (this.status === Soup.Status.OK)
    }
  }

  text () {
    return this.body
  }

  json () {
    try {
      return JSON.parse(this.text())
    } catch (e) {
      return null
    }
  }
}

const appendHeaders = (message, headers) => {
  const headerNames = Object.keys(headers)
  headerNames.forEach(headerName => message.request_headers.append(headerName, headers[headerName]))
}

const appendCookies = (message, rawCookies) => {
  const cookies = rawCookies.map(rawCookie => Soup.Cookie.parse(rawCookie, null))
  Soup.cookies_to_request(cookies, message)
}

export const fetch = ({ url, method = 'GET', headers, queryParameters, cookies = null, cancellable = null }) => {
  return new Promise((resolve, reject) => {
    url = url + buildQueryString(queryParameters)

    const request_message = Soup.Message.new(method, url)

    // Always force the User-Agent header
    request_message.request_headers.append('User-Agent', DEFAULT_CHROME_USER_AGENT)

    if (headers) {
      appendHeaders(request_message, headers)
    }

    if (cookies) {
      appendCookies(request_message, cookies)
    }

    const session = getSession()

    session.send_and_read_async(request_message, null, cancellable, (source, response_message) => {
      let body = ''

      try {
        const bytes = session.send_and_read_finish(response_message)
        const decoder = new TextDecoder()
        body = decoder.decode(bytes.get_data())
      } catch (e) {
        if (e.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED)) {
          reject(e)
          return
        }
        console.error(`Could not parse soup response body ${e}`)
      }

      const response = new Response(request_message, body)

      resolve(response)
    })
  })
}
