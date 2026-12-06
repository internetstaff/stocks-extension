import GLib from 'gi://GLib'
import Gio from 'gi://Gio'

const fixturesDir = Gio.File.new_for_uri(import.meta.url).get_parent().get_child('fixtures')

export const loadFixtureText = relativePath => {
  const [, contents] = GLib.file_get_contents(fixturesDir.get_child(relativePath.split('/')[0]).get_child(relativePath.split('/')[1]).get_path())
  return new TextDecoder().decode(contents)
}

export const loadFixtureJson = relativePath => JSON.parse(loadFixtureText(relativePath))
