const NAMED_ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const MAX_CODE_POINT = 0x10FFFF

const decodeEntity = (match, name) => {
  if (name[0] !== '#') {
    return NAMED_ENTITIES[name] ?? match
  }

  const code = name[1] === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)

  return code <= MAX_CODE_POINT ? String.fromCodePoint(code) : match
}

// CDATA is taken verbatim, everything else gets its entities decoded (in a single pass, so "&amp;lt;" becomes "&lt;")
const decodeText = text => text.replace(/<!\[CDATA\[([\s\S]*?)\]\]>|&(#\d+|#x[\da-f]+|\w+);/gi,
  (match, cdata, entity) => entity ? decodeEntity(match, entity.toLowerCase()) : cdata)

const readTag = (xml, tag) => {
  const match = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`).exec(xml)

  return match ? decodeText(match[1]).trim() : ''
}

// Reads the few flat fields needed from an RSS feed, this is not a general XML parser
export const parseRssItems = text => [...String(text ?? '').matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)].map(([, item]) => ({
  title: readTag(item, 'title'),
  link: readTag(item, 'link'),
  description: readTag(item, 'description'),
  pubDate: readTag(item, 'pubDate')
}))
