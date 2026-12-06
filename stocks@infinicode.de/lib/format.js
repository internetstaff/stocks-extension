// Minimal printf style formatting for translated templates: supports %s, %d and %%
export const formatString = (template, ...args) => {
  let index = 0

  return String(template).replace(/%([sd%])/g, (match, type) => {
    if (type === '%') {
      return '%'
    }

    const arg = args[index++]

    return type === 'd' ? String(parseInt(arg)) : String(arg)
  })
}
