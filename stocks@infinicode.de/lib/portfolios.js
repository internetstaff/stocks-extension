// Pure list operations for the portfolio and symbol lists in the preferences.
// All functions work on plain arrays of items with an `id` and return new arrays (items are shared, not cloned).

export const findIndexById = (items, id) => items.findIndex(item => item.id === id)

export const findById = (items, id) => items.find(item => item.id === id)

export const appendItem = (items, item) => [...items, item]

export const removeItem = (items, id) => {
  const pos = findIndexById(items, id)

  if (pos === -1) {
    return items
  }

  return [...items.slice(0, pos), ...items.slice(pos + 1)]
}

// Returns a new array where the item with the given id has the changes applied (a shallow copy of the item)
export const editItem = (items, id, changes) => {
  const pos = findIndexById(items, id)

  if (pos === -1) {
    return items
  }

  return items.map((item, index) => (index === pos ? { ...item, ...changes } : item))
}

// Removes the moving item and inserts it at the position the target item had before the move
export const moveItem = (items, movingItemId, targetId) => {
  const movingItemPos = findIndexById(items, movingItemId)
  const targetPos = findIndexById(items, targetId)

  if (movingItemPos < 0 || targetPos < 0) {
    return items
  }

  const result = [...items]
  const [movedItem] = result.splice(movingItemPos, 1)
  result.splice(targetPos, 0, movedItem)

  return result
}

export const otherPortfolios = (portfolios, portfolioId) => portfolios.filter(item => item.id !== portfolioId)
