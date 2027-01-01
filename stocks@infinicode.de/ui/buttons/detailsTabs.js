import { Translations } from '../../lib/translations.js'
import { ButtonGroup } from './buttonGroup.js'

// Tab bar shared by the screens of a single stock; `selected` is the name of the screen it is shown on
export const createDetailsTabs = ({ selected, portfolioId, quoteSummary, mainEventHandler }) => {
  const tabs = new ButtonGroup({
    style_class: 'stock-details-tab-button-group',
    enableScrollbar: false,
    y_expand: false,
    buttons: [
      { value: 'stock-details', label: Translations.TABS.KEY_DATA },
      { value: 'stock-transactions', label: Translations.TABS.TRANSACTIONS },
      { value: 'stock-news-list', label: Translations.TABS.NEWS }
    ].map(tab => ({ ...tab, selected: tab.value === selected }))
  })

  tabs.connect('clicked', (_, stButton) => mainEventHandler.emit('show-screen', {
    screen: stButton.buttonData.value,
    additionalData: { portfolioId, item: quoteSummary }
  }))

  return tabs
}
