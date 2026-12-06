// Tiny test harness for gjs (no built-in assert module).

import GLib from 'gi://GLib'

const tests = []

export class AssertionError extends Error {
  constructor (message) {
    super(message)
    this.name = 'AssertionError'
  }
}

export function test (name, fn) {
  tests.push({name, fn})
}

// console is frozen in gjs, so console.error/warn cannot be stubbed. Both end up in GLib's log writer, so
// install a writer once that can be muted; unmuted messages still go to stderr.
let silenced = 0
let writerInstalled = false

const installLogWriter = () => {
  if (writerInstalled) return
  writerInstalled = true
  GLib.log_set_writer_func((level, fields) => {
    if (!silenced) {
      const message = fields.MESSAGE
      printerr(typeof message === 'string' ? message : new TextDecoder().decode(message))
    }
    return GLib.LogWriterOutput.HANDLED
  })
}

// Runs fn (sync or async) with console.error/warn output muted, for tests that exercise expected error paths
export async function withSilencedConsole (fn) {
  installLogWriter()
  silenced++
  try {
    return await fn()
  } finally {
    silenced--
  }
}

const show = value => {
  try {
    const json = JSON.stringify(value, (k, v) => (v === undefined ? '__undefined__' : v))
    return json === undefined ? String(value) : json
  } catch (e) {
    return String(value)
  }
}

export function equal (actual, expected, message = '') {
  if (!Object.is(actual, expected) && !(actual === 0 && expected === 0)) {
    throw new AssertionError(`${message} expected ${show(expected)}, got ${show(actual)}`.trim())
  }
}

function structurallyEqual (a, b) {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
  }
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  if (keysA.length !== keysB.length) return false
  return keysA.every(key => Object.prototype.hasOwnProperty.call(b, key) && structurallyEqual(a[key], b[key]))
}

export function deepEqual (actual, expected, message = '') {
  if (!structurallyEqual(actual, expected)) {
    throw new AssertionError(`${message} expected ${show(expected)}, got ${show(actual)}`.trim())
  }
}

export function ok (value, message = 'expected truthy value') {
  if (!value) throw new AssertionError(message)
}

export function throws (fn, message = 'expected function to throw') {
  try {
    fn()
  } catch (e) {
    return e
  }
  throw new AssertionError(message)
}

export function approx (actual, expected, eps = 1e-9, message = '') {
  if (typeof actual !== 'number' || Math.abs(actual - expected) > eps) {
    throw new AssertionError(`${message} expected ${expected} +/- ${eps}, got ${actual}`.trim())
  }
}

export async function runAll (label = '') {
  const result = {passed: 0, failed: 0}
  for (const t of tests) {
    const name = label ? `${label}: ${t.name}` : t.name
    let error = null
    try {
      await t.fn()
    } catch (e) {
      error = e
    }
    if (error) {
      result.failed++
      print(`  FAIL ${name}\n    ${error.message}${error instanceof AssertionError ? '' : `\n${error.stack}`}`)
    } else {
      result.passed++
      print(`  ok   ${name}`)
    }
  }
  tests.length = 0
  return result
}
