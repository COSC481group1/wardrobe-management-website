
 // Save, load, or delete uploaded clothing images in the browser database
export async function uploadedClosetStore(action, items = []) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('wardrobe-closet', 1)

    request.onupgradeneeded = () => {
      request.result.createObjectStore('images', { keyPath: 'id' })
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(
        'images',
        action === 'read' ? 'readonly' : 'readwrite'
      )

      const store = transaction.objectStore('images')
      let result = []

      if (action === 'read') {
        const request = store.getAll()
        request.onsuccess = () => {
          result = request.result
        }
      } else if (action === 'delete') {
        items.forEach(item => store.delete(item.id))
      } else {
        items.forEach(item => store.put(item))
      }

      transaction.oncomplete = () => resolve(result)
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}
