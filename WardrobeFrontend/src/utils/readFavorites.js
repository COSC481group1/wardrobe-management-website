// load the saved favorite items from local storage
export function readFavorites() {
  try { return JSON.parse(localStorage.getItem('wardrobe-favorites') || '[]') } catch { return [] }
}