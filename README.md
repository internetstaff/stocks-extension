# [Stocks Extension](https://extensions.gnome.org/extension/1422/stocks-extension/)

*Stocks Extension* displays stock quotes in your GNOME Shell panel, with portfolios, charts, and transaction tracking.

Supports GNOME Shell 46–51.

<p align="middle">
    <img alt="Settings portfolio list and the quote overview for a portfolio" src="images/overview.png" width="700">
</p>

<p align="middle">
    <img alt="Stock detail view with key data and price chart" src="images/crayons.png" width="350">
    <img alt="Transactions view for a stock" src="images/transactions.png" width="350">
</p>

----

## Installation

This extension is available in the [GNOME Shell Extension Directory](https://extensions.gnome.org/extension/1422/stocks-extension/).

### Manual Installation

#### Release Package
[Download](https://github.com/internetstaff/stocks-extension/releases) a release and put the content into `~/.local/share/gnome-shell/extensions/stocks@infinicode.de` (you need to create a directory).

#### Make install

Clone the repo and run `make install`

## Add Stocks

To add stocks you need the Yahoo Finance symbol, e.g. *AHLA.DE*. You can find symbols with the search on [Yahoo Finance](https://finance.yahoo.com/).

1. Open the extension's Settings and go to the **Portfolios** tab
2. Select a portfolio, or click **+** at the bottom of the Portfolio List to create one
3. In the portfolio's symbol list, click **+** at the bottom of the list
4. Enter the symbol and give it a name

## Data Provider

Data is provided by [Yahoo Finance](https://finance.yahoo.com/). This is not an official API: quotes may be delayed, and the data source can change or break without notice.

Data is cached for no less than 5 minutes and will reload automatically. Click refresh to force a fresh pull immediately.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development, debugging, translation and release instructions.
