import { test, equal } from '../harness.js'
import { formatString } from '../../stocks@infinicode.de/lib/format.js'

test('formatString replaces %s and %d in order', () => {
  equal(formatString('%s has %d items', 'list', 3), 'list has 3 items')
})

test('formatString works for the translation templates in use', () => {
  equal(formatString('%dy', 6), '6y')
  equal(formatString('List %d', 2), 'List 2')
  equal(formatString('%s/yr', '5%'), '5%/yr')
  equal(formatString('Remove %s?', 'A %s B'), 'Remove A %s B?', 'arguments are not re-scanned')
})

test('formatString %d truncates to an integer and %s stringifies', () => {
  equal(formatString('%d', 3.9), '3')
  equal(formatString('%d', '12'), '12')
  equal(formatString('%s', null), 'null')
  equal(formatString('%s', 5), '5')
})

test('formatString supports %% and leaves missing arguments visible', () => {
  equal(formatString('100%% of %s', 'x'), '100% of x')
  equal(formatString('%s and %s', 'a'), 'a and undefined')
})

test('formatString without placeholders returns the template', () => {
  equal(formatString('plain', 1, 2), 'plain')
})
