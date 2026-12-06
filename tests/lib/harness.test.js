import {test, equal, deepEqual, ok, throws, approx} from '../harness.js'

test('harness assertions work', () => {
  equal(1 + 1, 2)
  deepEqual({a: [1, {b: 2}]}, {a: [1, {b: 2}]})
  ok(true)
  throws(() => { throw new Error('x') })
  approx(0.1 + 0.2, 0.3, 1e-9)
})

test('harness supports async tests', async () => {
  const value = await Promise.resolve(42)
  equal(value, 42)
})
