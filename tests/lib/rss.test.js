import { test, equal, deepEqual } from '../harness.js'
import { parseRssItems } from '../../stocks@infinicode.de/lib/rss.js'
import { createNewsListFromYahooData } from '../../stocks@infinicode.de/lib/dto/newsList.js'

const feed = items => `<rss><channel><title>Channel</title>${items}</channel></rss>`

test('reads a feed with a single item and ignores the channel title', () => {
  const text = feed('<item><title>One</title><link>https://x.test/?a=1&amp;b=2</link><pubDate>P</pubDate></item>')
  deepEqual(parseRssItems(text), [{ title: 'One', link: 'https://x.test/?a=1&b=2', description: '', pubDate: 'P' }])
  equal(createNewsListFromYahooData(text).Items.length, 1)
})

test('reads CDATA verbatim and decodes entities exactly once', () => {
  const [item] = parseRssItems(feed('<item><title><![CDATA[A & B &amp; C]]></title><description>&amp;lt;b&amp;gt; &#8217; &#x1F600;</description></item>'))
  equal(item.title, 'A & B &amp; C')
  equal(item.description, '&lt;b&gt; ’ 😀')
})

test('keeps unknown and invalid entities as they are', () => {
  const [item] = parseRssItems(feed('<item><title>&nbsp; &#x110000; &#99999999;</title></item>'))
  equal(item.title, '&nbsp; &#x110000; &#99999999;')
})

test('reads tags with attributes, trims values and ignores other namespaces', () => {
  const [item] = parseRssItems(feed('<item a="1"><media:title>No</media:title><title type="text">\n  Yes\n</title><description/></item>'))
  deepEqual(item, { title: 'Yes', link: '', description: '', pubDate: '' })
})

test('input without items is empty', () => {
  for (const input of ['not xml', '', null, undefined, feed('')]) {
    deepEqual(parseRssItems(input), [])
  }
})
