import { test, equal, deepEqual, ok } from '../harness.js'
import {
  appendItem, editItem, findById, findIndexById, moveItem, otherPortfolios, removeItem
} from '../../stocks@infinicode.de/lib/portfolios.js'

const items = () => [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]
const ids = list => list.map(item => item.id)

test('findIndexById / findById', () => {
  const list = items()
  equal(findIndexById(list, 'b'), 1)
  equal(findIndexById(list, 'zz'), -1)
  equal(findById(list, 'c'), list[2])
  equal(findById(list, 'zz'), undefined)
})

test('appendItem returns a new array with the item at the end', () => {
  const list = items()
  const result = appendItem(list, { id: 'd' })
  deepEqual(ids(result), ['a', 'b', 'c', 'd'])
  equal(list.length, 3)
})

test('removeItem removes by id and does not mutate', () => {
  const list = items()
  deepEqual(ids(removeItem(list, 'b')), ['a', 'c'])
  equal(list.length, 3)
})

test('removeItem with an unknown id changes nothing', () => {
  deepEqual(ids(removeItem(items(), 'zz')), ['a', 'b', 'c'])
})

test('editItem applies changes to a copy of the item', () => {
  const list = items()
  const result = editItem(list, 'b', { name: 'Bee' })
  equal(result[1].name, 'Bee')
  equal(result[1].id, 'b')
  equal(list[1].name, 'B')
  equal(result[0], list[0])
})

test('editItem with an unknown id changes nothing', () => {
  deepEqual(editItem(items(), 'zz', { name: 'x' }), items())
})

test('moveItem forward puts the item at the target position', () => {
  deepEqual(ids(moveItem(items(), 'a', 'c')), ['b', 'c', 'a'])
})

test('moveItem backward puts the item at the target position', () => {
  deepEqual(ids(moveItem(items(), 'c', 'a')), ['c', 'a', 'b'])
})

test('moveItem onto itself keeps the order', () => {
  deepEqual(ids(moveItem(items(), 'b', 'b')), ['a', 'b', 'c'])
})

test('moveItem with unknown ids changes nothing and does not mutate', () => {
  const list = items()
  deepEqual(ids(moveItem(list, 'zz', 'a')), ['a', 'b', 'c'])
  deepEqual(ids(moveItem(list, 'a', 'zz')), ['a', 'b', 'c'])
  deepEqual(ids(moveItem(list, 'a', 'c')), ['b', 'c', 'a'])
  deepEqual(ids(list), ['a', 'b', 'c'])
})

test('otherPortfolios excludes the given portfolio', () => {
  const result = otherPortfolios(items(), 'b')
  deepEqual(ids(result), ['a', 'c'])
  ok(otherPortfolios([], 'b').length === 0)
})
