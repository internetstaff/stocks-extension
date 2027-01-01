import { parseRssItems } from '../rss.js'

export const NewsList = class NewsList {
  constructor () {
    this.Items = []
    this.Error = null
  }
}

const NewsPreviewItem = class NewsPreviewItem {
  constructor () {
    this.Description = null
    this.Link = null
    this.Title = null
    this.Date = null
  }
}

export const createNewsListFromYahooData = (responseData, error) => {
  const newObject = new NewsList()

  newObject.Error = error ?? null

  newObject.Items = parseRssItems(responseData).map(item => {
    const previewItem = new NewsPreviewItem()

    previewItem.Description = item.description
    previewItem.Title = item.title
    previewItem.Link = item.link
    previewItem.Date = new Date(item.pubDate)

    return previewItem
  })

  return newObject
}
