# Changelog

## [Unreleased]

### Changed
- The stock overview shrinks to fit its list, up to the previous 630px, instead of always being that tall
- Preferences use GNOME's standard number fields and sub-pages

### Fixed
- Ticker and stock overview recover after starting without an internet connection: the refresh button now also refreshes the ticker, and failed ticker fetches are retried after a minute
- The stock overview shows "Could not load data" when loading fails, instead of staying on "Loading Data"
- "Loading Data" no longer replaces an already loaded ticker when two loads overlap
- News with a single entry is no longer shown as an empty list
- The stock overview and ticker no longer turn empty when Yahoo rejects the login, the affected stocks show an error instead
- News can be refreshed again after Yahoo rejected a request, and shows "Could not load data" meanwhile
- The detail screen shows prices in pence and similar subunits as `GBp` instead of `£`, like the overview
- The detail screen shows an error with working navigation when its data can't be loaded, instead of staying blank
- "Use instrument names from provider" takes effect right away, instead of after the next refresh
- Transactions show `--` instead of a total loss when the current price could not be loaded
- Saving a symbol in preferences no longer scrolls a long list back to the top
- All requests share one HTTP session, which is closed when the extension is disabled

## [41] - 2026-12-12

### Added
- Move a stock and its transactions to another portfolio from the symbol list in preferences (merges if the target already lists it)
- Date picker in the transaction form, with typed entry and year paging; new transactions get a fixed midnight time so same-day buys and sells order predictably
- Inline confirmation before deleting a transaction
- Confirmation dialogs before removing a symbol or portfolio in settings
- "No chart data available" hint when Yahoo returns no data points (e.g. 1D on weekends)

### Changed
- Redesigned the transaction cards: currency-prefixed, signed figures in a Cost/Value/Gain layout, with held duration and annualized return, formatted for the system locale
- Redesigned the stock KeyData screen: price header with colored change, Open/High/Low and Prev. Close/Close/Volume grid, localized timestamps, and a chart that fills the remaining space and is drawn green above and red below the reference (previous close on 1D)
- Redesigned the news cards: dimmed timestamp above the headline, dotted rules removed, feed-truncated summaries normalized to a single ellipsis and length-capped, tighter spacing
- The selected item in a button group is now highlighted with a filled accent pill instead of an underline
- README screenshots updated
- `make` no longer rewrites the translation template when only its creation date would change

### Fixed
- Removing a symbol or portfolio in settings now also deletes its transactions (kept while the same symbol is still listed in the portfolio)
- Changing the chart range no longer rebuilds the whole screen, which caused Clutter allocation warnings in the journal
- "Object BoxPointer has been already deallocated" warning in the journal after disabling the extension
- Signal handlers on the panel menu and the internal event bus are now disconnected when the extension is disabled
- Restoring a list's scroll position no longer runs after the list has been destroyed, and no longer stacks up multiple pending restores

## [40] - 2026-12-05

### Changed
- Redesigned the stock overview as a compact table (name, price, change, percent); volume, timestamp and transaction totals are now only shown on the detail screen
- Minor UI tweaks
- Ticker text in the panel is now the same size as the clock (the two-line layout stays smaller to fit)
- Prices in the overview and ticker now show the currency symbol before the amount
- Numbers are formatted for the system locale, with thousands separators and the local decimal separator
- The "Show pre/post-market prices" setting (formerly "Show off-market prices in Ticker") now also applies to the stock overview
- Pre-market prices are marked with a `PRE` tag instead of `*` in the ticker, overview and detail screen; after-hours prices are shown untagged, with the change measured from the previous close so it reflects the whole day's move
- Project URL now points to github.com/internetstaff/stocks-extension; README reworked, development and release notes moved to the new CONTRIBUTING.md, and CODE_OF_CONDUCT.md added

### Fixed
- Extension fails to load on GNOME 46 and 47 with "No property orientation" (`St.BoxLayout.orientation` only exists since GNOME 48)
- Currency symbol is derived from the currency code when Yahoo doesn't provide one; pence (`GBp`) and similar subunit currencies are no longer shown as pounds
- Quotes are now matched case-insensitively, so lowercase symbols work in the ticker
- Old pre/post-market quotes that Yahoo keeps sending for thinly traded symbols (sometimes days old) are now ignored
- Pre-market sessions without data were treated as post-market
- A missing pre/post-market change percentage now shows `--` instead of `NaN`, and tiny negative changes no longer show as `-0.00`

## [39] - 2026-10-11

### Added
- GNOME 51 compatibility

### Removed
- EastMoney data provider; Yahoo Finance is now the only provider. Existing EastMoney symbols will show an "Invalid Provider" error and can be edited or removed in settings

## [38] - 2026-05-10

### Added
- GNOME 50 compatibility

### Fixed
- Ticker always shows the configured number of stocks, wrapping around to the start of the list when needed
- Spacing between multiple stocks in the ticker; removed the stray space before `%`

## [37] - 2026-02-21

### Added
- GNOME 49 compatibility
- Separate data refresh interval setting (minimum 5 minutes) distinct from the ticker rotation interval, with a floor to prevent hammering data providers
- Schema changes now trigger automatic recompile in the build process

### Fixed
- Yahoo Finance authentication: reworked cookie/crumb handling to reliably obtain a valid session and cache credentials for 30 days; invalid cached crumbs (e.g. stale "too many requests" responses) are now detected and refreshed
- Ticker panel item no longer renders with an unintended background; stray invisible delimiters between ticker entries removed
- Settings window no longer shows a blank page before content appears on first open
- Work to prevent stale references across disable/re-enable cycles
- A single shared `Soup.Session` is now reused across all HTTP requests instead of constructing a new session per request
- `console.warn` / `console.error` / `console.debug` used throughout in place of the removed `log()` / `global.log()` APIs

### Removed
- Donate and source-link icon assets removed from the About preferences page
- GPL v2 link in About page corrected to GPL v3

## [36] - 2025-01-01

- Added GNOME 48 support

## [35] - 2024-01-01

- See repository history
