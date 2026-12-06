// Test runner. Run with `npm test`, which runs the whole suite once per timezone below.
// Debug a single zone with `gjs -m tests/run.js --tz=UTC`.
//
// The timezone cannot be changed inside a running process (SpiderMonkey caches it), so the parent process
// spawns this script again per zone with TZ set. Children are marked with STOCKS_TEST_CHILD and run the suite.
// Output of passing zones is reduced to their summary line, failing zones are printed in full.
import Gio from 'gi://Gio'
import GLib from 'gi://GLib'
import System from 'system'

import {runAll} from './harness.js'

const TIMEZONES = ['UTC', 'America/Los_Angeles', 'Asia/Tokyo', 'Pacific/Kiritimati']

const isChild = GLib.getenv('STOCKS_TEST_CHILD') === '1'

if (!isChild) {
  const requested = ARGV.find(arg => arg.startsWith('--tz='))?.slice('--tz='.length)
  const zones = requested ? [requested] : TIMEZONES
  const script = Gio.File.new_for_uri(import.meta.url).get_path()
  let failedZones = 0

  for (const zone of zones) {
    const launcher = new Gio.SubprocessLauncher({flags: Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_MERGE})
    launcher.setenv('TZ', zone, true)
    launcher.setenv('LC_ALL', 'C.UTF-8', true)
    launcher.setenv('STOCKS_TEST_CHILD', '1', true)

    const process = launcher.spawnv(['gjs', '-m', script])
    const [, output] = process.communicate_utf8(null, null)
    const lines = output.trimEnd().split('\n')

    if (process.get_successful()) {
      print(`TZ=${zone}: ${lines[lines.length - 1]}`)
    } else {
      failedZones++
      print(`== TZ=${zone}: FAILED\n${output}`)
    }
  }

  System.exit(failedZones > 0 ? 1 : 0)
}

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
const total = {passed: 0, failed: 0}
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

print(`\n${total.passed} passed, ${total.failed} failed, ${loadErrors} load errors`)
System.exit(total.failed > 0 || loadErrors > 0 ? 1 : 0)
