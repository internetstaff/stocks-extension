export let Translations = {}

export const initTranslations = (_) => {
  Translations = {
    EXTENSION: {
      NAME: _('Stocks Extension'),
      DESCRIPTION: _('A extension to display stock quotes in GNOME Shell Panel')
    },
    BACK: _('back'),
    FILTER_PLACEHOLDER: _('Filter Results'),
    LOADING_DATA: _('Loading Data'),
    NO_SYMBOLS_CONFIGURED_ERROR: _('No Symbols / Tickers configured.'),
    EMPTY_TICKER_TEXT: _('stocks'),
    UNKNOWN: _('UNKNOWN'),
    INVALID_PROVIDER: _('Invalid Provider'),
    PROVIDERS: {
      YAHOO: _('Yahoo')
    },
    TRANSACTIONS: {
      INVALID_PRICE: _('Price could not be parsed'),
      INVALID_AMOUNT: _('Amount must be a whole number'),
      INVALID_DATE: _('Date could not be parsed'),
      TITLE_TRANSACTION_TYPE: _('Transaction Type'),
      NO_TRANSACTIONS_ERROR: _('No transactions, use the + Icon in the Search Bar to add transactions.'),
      UNSOLD_ITEMS: _('%d of this transactions could not be assigned, check if your transactions are correct'),
      HELD: _('held %s'),
      PER_YEAR: _('%s/yr'),
      DURATION_YEARS: _('%dy'),
      DURATION_MONTHS: _('%dmo'),
      DURATION_DAYS: _('%dd')
    },
    SETTINGS: {
      ADD_SYMBOL: _('Add Symbol'),
      ADD_PORTFOLIO: _('Add Portfolio'),
      PORTFOLIO_NAME: _('Portfolio Name'),
      DEFAULT_PORTFOLIO_NAME: _('List %d'),
      QUOTE_NAME: _('Name'),
      SYMBOL: _('Symbol'),
      SHOW_IN_TICKER_LABEL: _('In Ticker?'),
      SHOW_IN_TICKER_INFO: _(' - in Ticker'),
      PROVIDER: _('Provider'),
      REMOVE_CONFIRMATION_TEXT: _('Remove %s?'),
      REMOVE_SYMBOL_WARNING: _('All transactions of this symbol will be deleted as well.'),
      REMOVE_PORTFOLIO_WARNING: _('All symbols and transactions of this portfolio will be deleted as well.'),
      TITLE_GENERAL: _('General'),
      TITLE_SETTINGS: _('Settings'),
      TITLE_ABOUT: _('About'),
      TITLE_SYMBOLS: _('Symbols'),
      TITLE_SYMBOLS_LIST: _('Symbol List'),
      TITLE_PORTFOLIOS: _('Portfolios'),
      TITLE_PORTFOLIOS_LIST: _('Portfolio List'),
      TITLE_PORTFOLIO_SYMBOLS: _('%s Symbols'),
      POSITION_IN_PANEL: _('Position in Panel'),
      POSITION_IN_PANEL_LEFT: _('Left'),
      POSITION_IN_PANEL_CENTER: _('Center'),
      POSITION_IN_PANEL_RIGHT: _('Right'),
      TICKER_DISPLAY_VARIATION: {
        TITLE: _('Ticker Display Variation'),
        COMPACT: _('Compact'),
        REGULAR: _('Regular'),
        TREMENDOUS: _('Tremendous'),
        MINIMAL: _('Minimal')
      },
      TICKER_STOCK_AMOUNT_LABEL: _('Items to show in ticker'),
      TICKER_INTERVAL_LABEL: _('Stock Panel Ticker Interval in Seconds'),
      REFRESH_INTERVAL_LABEL: _('Data Refresh Interval in Minutes'),
      SHOW_TICKER_OFF_MARKET_PRICES_LABEL: _('Show pre/post-market prices'),
      USE_NAMES_FROM_PROVIDER_LABEL: _('Use instrument names from provider')
    },
    STOCKS: {
      SYMBOL: _('Symbol'),
      CHANGE: _('Change'),
      CHANGE_PRE_MARKET: _('Pre Market*'),
      CHANGE_POST_MARKET: _('Post Market*'),
      VOLUME: _('Volume'),
      EXCHANGE: _('Exchange'),
      PREVIOUS_CLOSE: _('Prev. Close'),
      OPEN: _('Open'),
      CLOSE: _('Close'),
      HIGH: _('High'),
      LOW: _('Low'),
      TIME: _('Time'),
      TIME_PRE_MARKET: _('Before Hours*'),
      TIME_POST_MARKET: _('After Hours*'),
      PRE_MARKET: _('Pre Market*'),
      POST_MARKET: _('Post Market*'),
      REALIZED: _('Realized'),
      GAIN: _('Gain'),
      VALUE: _('Value'),
      COST: _('Cost'),
      PRICE: _('Price'),
      TRANSACTION_TYPE: {
        BUY: _('Buy'),
        SELL: _('Sell')
      }
    },
    TABS: {
      KEY_DATA: _('Key Data'),
      TRANSACTIONS: _('Transactions'),
      NEWS: _('News')
    },
    CHART: {
      NO_DATA: _('No chart data available'),
      RANGES: {
        INTRADAY: _('1D'),
        WEEK: _('5D'),
        MONTH: _('1M'),
        HALF_YEAR: _('6M'),
        YEAR_TO_DATE: _('YTD'),
        YEAR: _('1Y'),
        FIVE_YEARS: _('5Y'),
        MAX: _('Max'),
      }
    },
    DATE_PICKER: {
      PREVIOUS_YEAR: _('Previous year'),
      NEXT_YEAR: _('Next year'),
      PREVIOUS_MONTH: _('Previous month'),
      NEXT_MONTH: _('Next month'),
      OPEN_CALENDAR: _('Open calendar')
    },
    MISC: {
      SAVE: _('Save'),
      DELETE: _('Delete'),
      MOVE_TO_PORTFOLIO: _('Move to portfolio…'),
      CANCEL: _('Cancel'),
      DATE: _('Date'),
      ALLTIME: _('Alltime'),
      TOTAL: _('Total'),
      TODAY: _('Today'),
      AMOUNT: _('Amount'),
      OS: _('OS'),
      EXTENSION_VERSION: _('Extension Version'),
      GIT_COMMIT: _('Git Commit'),
      GNOME_VERSION: _('GNOME Version'),
      SESSION_TYPE: _('Session Type'),
    }
  }
}
