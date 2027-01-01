import { test, equal, deepEqual, ok } from '../harness.js'
import { SettingsListModel } from '../../stocks@infinicode.de/prefs/subcomponents/settingsListModel.js'

// Mirrors GSettings: saving different data calls the 'changed' handlers synchronously
const setup = (stored = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }]) => {
  const handlers = new Map()
  const notify = key => handlers.forEach(handler => handler(null, key))
  const context = { stored, notify, handlers, saves: 0, emissions: [] }

  context.model = new SettingsListModel({
    settings: {
      connect: (name, handler) => { handlers.set(1, handler); return 1 },
      disconnect: id => handlers.delete(id)
    },
    load: () => JSON.parse(JSON.stringify(context.stored)),
    save: objects => {
      context.stored = JSON.parse(JSON.stringify(objects))
      context.saves++
      notify('portfolios')
    },
    createDefault: count => ({ name: `New ${count}` })
  })
  context.model.connect('items-changed', (model, ...change) => context.emissions.push(change))
  context.names = () => context.stored.map(item => item.name).join('')
  context.shown = () => Array.from({ length: context.model.get_n_items() }, (_, i) => context.model.get_item(i).data.name).join('')

  return context
}

test('saving an edit changes one row instead of resetting the list', () => {
  const c = setup()
  const untouched = c.model.get_item(0)
  c.model.edit('b', { name: 'Bee' })
  equal(c.names(), 'ABeeC')
  equal(c.shown(), 'ABeeC')
  deepEqual(c.emissions, [[1, 1, 1]])
  ok(c.model.get_item(0) === untouched)
})

test('an edit without a change touches nothing', () => {
  const c = setup()
  c.model.edit('b', { name: 'B' })
  deepEqual(c.emissions, [])
})

test('appending adds one row at the end with its own id', () => {
  const c = setup()
  c.model.append()
  equal(c.names(), 'ABCNew 4')
  deepEqual(c.emissions, [[3, 0, 1]])
  ok(c.stored[3].id)
  equal(c.model.find(c.stored[3].id).name, 'New 4')
})

test('removing returns the removed data', () => {
  const c = setup()
  deepEqual(c.model.remove('b'), { id: 'b', name: 'B' })
  equal(c.names(), 'AC')
  deepEqual(c.emissions, [[1, 1, 0]])
  equal(c.model.find('b'), undefined)
})

test('moving touches only the moved row, others may be in the middle of an edit', () => {
  const c = setup()
  c.model.move('a', 'c')
  equal(c.names(), 'BCA')
  c.model.move('a', 'c')
  equal(c.names(), 'BAC')
  equal(c.shown(), 'BAC')
  deepEqual(c.emissions, [[0, 1, 0], [2, 0, 1], [2, 1, 0], [1, 0, 1]])
  equal(c.saves, 2)
})

test('unknown ids and a move onto itself neither change nor save anything', () => {
  const c = setup()
  equal(c.model.remove('x'), null)
  c.model.edit('x', { name: 'X' })
  c.model.move('x', 'a')
  c.model.move('a', 'x')
  c.model.move('a', 'a')
  equal(c.saves, 0)
  deepEqual(c.emissions, [])
})

test('an outside change updates the list', () => {
  const c = setup()
  c.stored = [{ id: 'z', name: 'Z' }]
  c.notify('portfolios')
  deepEqual(c.emissions, [[0, 3, 1]])
  equal(c.shown(), 'Z')
})

test('unrelated settings do not reload the list', () => {
  const c = setup()
  c.stored = []
  c.notify('ticker-interval')
  deepEqual(c.emissions, [])
})

test('stored fields this version does not know are kept', () => {
  const c = setup([{ id: 'a', name: 'A', future: 1 }])
  c.model.edit('a', { name: 'B' })
  deepEqual(c.stored, [{ id: 'a', name: 'B', future: 1 }])
})

test('items stored without an id can be edited and removed', () => {
  const c = setup([{ name: 'A' }, { name: 'B' }])
  c.model.edit(c.model.get_item(1).id, { name: 'Bee' })
  equal(c.names(), 'ABee')
  c.model.remove(c.model.get_item(0).id)
  equal(c.names(), 'Bee')
})

test('a disconnected model ignores later changes', () => {
  const c = setup()
  c.model.disconnectSettings()
  c.model.disconnectSettings()
  equal(c.handlers.size, 0)
})

test('items stored without an id keep their row when something else changes', () => {
  const c = setup([{ name: 'A' }, { name: 'B' }, { name: 'B' }, { name: 'C' }])
  const ids = () => Array.from({ length: c.model.get_n_items() }, (_, i) => c.model.get_item(i).id)
  const [, b, b2, last] = ids()
  c.notify('portfolios')
  deepEqual(c.emissions, [])
  equal(new Set(ids()).size, 4)
  c.stored = c.stored.slice(1)
  c.notify('portfolios')
  deepEqual(c.emissions, [[0, 1, 0]])
  deepEqual(ids(), [b, b2, last])
})
