## AI

AI is welcome, but please review the code yourself and test your work before opening a PR.

## Requirements

Consider the [Gnome Shell Extension Review Guidelines](https://gjs.guide/extensions/review-guidelines/review-guidelines.html)

Consider supported Gnome Shell versions currently listed in metadata.json

## Building

`make install` and `make package` need `make`, gettext (`msgfmt`, `msgmerge`, `xgettext`) and `glib-compile-schemas` (from the GLib development tools, e.g. `glib2-devel` on Fedora, `libglib2.0-bin` on Debian/Ubuntu). `make package` also needs `gnome-extensions`, which ships with GNOME Shell (the `gnome-shell` package).

## Translations

Translations live in `stocks@infinicode.de/po/` (currently de, nl, sv). To add a language, copy `stocks@infinicode.de.pot` to `<lang>.po` and translate it. `make build` updates the template from the sources, merges it into the existing `.po` files and compiles them.

## License

This project is licensed under the GNU GPL v3; see [LICENSE](LICENSE). Contributions are accepted under the same license.

## Debugging

Since GNOME 49, nested sessions use `--devkit`, which needs the Mutter devkit viewer installed
(e.g. `sudo dnf install mutter-devkit` on Fedora). Without it the shell starts headless and no window appears.

```sh
make install
dbus-run-session -- gnome-shell --devkit --wayland
```

The extension must be enabled (`gnome-extensions enable stocks@infinicode.de`). Re-run `make install` and restart the nested session after each change.

## Releasing (maintainers)

Releases are built and published by GitHub Actions (`.github/workflows/main.yml`) whenever a `v*` tag is pushed.

1. Bump `"version"` in `stocks@infinicode.de/metadata.json` and add a matching entry to `CHANGELOG.md`.
2. Commit and push to `main`.
3. Tag the commit with the new version and push the tag:

   ```sh
   git tag v39
   git push origin v39
   ```

The workflow runs `make package` and creates a GitHub Release with auto-generated notes and `stocks-extension.zip` attached.

Publishing to [extensions.gnome.org](https://extensions.gnome.org/extension/1422/stocks-extension/) is a separate manual step: upload the `stocks-extension.zip` from the release (or a local `make package` build in `_build/`).
