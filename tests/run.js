import Gio from 'gi://Gio'
import System from 'system'

import {runAll} from './harness.js'

const testsDir = Gio.File.new_for_uri(import.meta.url).get_parent()

function discover (dir, found = []) {
  const enumerator = dir.enumerate_children('standard::name,standard::type', Gio.FileQueryInfoFlags.NONE, null)
  let info
  while ((info = enumerator.next_file(null))) {
    const child = dir.get_child(info.get_name())
    if (info.get_file_type() === Gio.FileType.DIRECTORY) discover(child, found)
    else if (info.get_name().endsWith('.test.js')) found.push(child)
  }
  return found
}

const files = discover(testsDir).sort((a, b) => a.get_uri().localeCompare(b.get_uri()))
const total = {passed: 0, failed: 0, pending: 0, pendingPassing: 0}
let loadErrors = 0

for (const file of files) {
  const rel = testsDir.get_relative_path(file)
  print(rel)
  try {
    await import(file.get_uri())
  } catch (e) {
    loadErrors++
    print(`  FAIL could not load ${rel}\n    ${e.message}\n${e.stack}`)
    continue
  }
  const result = await runAll()
  for (const key of Object.keys(total)) total[key] += result[key]
}

print(`\n${total.passed} passed, ${total.failed} failed, ${total.pending} pending, ${total.pendingPassing} pending now passing, ${loadErrors} load errors`)
System.exit(total.failed > 0 || loadErrors > 0 ? 1 : 0)
