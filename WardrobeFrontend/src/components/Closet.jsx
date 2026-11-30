
import React, { useState, useEffect, useRef } from 'react'
import ClosetItem from './ClosetItem'
import Icon from './Icon'
import { getArticles, uploadArticle } from '../api/wardrobe'
import { mapArticle } from '../utils/mapArticle'
import { uploadedClosetStore } from '../utils/uploadedClosetStore'

// Show all closet items and let the user upload, filter, or delete clothing
export function Closet({ favorites, toggleFavorite }) {
  const [articles, setArticles] = useState([])
  const [pendingAnalysisIds, setPendingAnalysisIds] = useState([])
  const [loadingArticles, setLoadingArticles] = useState(true)
  const [articleError, setArticleError] = useState('')


  // Refresh clothing articles from the backend
async function refreshArticles() {
  try {
    const data = await getArticles()
    setArticles(data)
    return data
  } catch (error) {
    console.error('Failed to refresh articles:', error)
    return null
  }
}

// Poll the backend while newly uploaded articles are being analyzed
useEffect(() => {
  if (pendingAnalysisIds.length === 0) return

  const interval = setInterval(async () => {
    try {
      const data = await getArticles()
      setArticles(data)

      const stillPending = pendingAnalysisIds.filter(id => {
        const article = data.find(item => item.articleId === id)

        // Keep polling if the article hasn't appeared in the response yet.
        if (!article) return true

        return (
          article.category === 'Misc' ||
          !article.description ||
          !article.palette ||
          !article.tags ||
          article.tags.length === 0
        )
      })

      setPendingAnalysisIds(stillPending)
    } catch (error) {
      console.error('Background analysis refresh failed:', error)
    }
  }, 3000)

  return () => clearInterval(interval)
}, [pendingAnalysisIds])

  // Load clothing articles from the backend
  useEffect(() => {
    getArticles()
      .then(data => {
        console.log('Database articles:', data)

        if (data.length > 0) {
          console.log('First article property names:', Object.keys(data[0]))

          console.log(
            'Image filenames:',
            data.map(article => ({
              id: article.articleId,
              imageId: article.imageId,
              filename: article.filename
            }))
          )
        } else {
          console.log('No clothing articles yet.')
        }

        setArticles(data)
      })
      .catch(error => {
        console.error('Failed to load articles:', error)
        setArticleError(error.message)
      })
      .finally(() => {
        setLoadingArticles(false)
      })
  }, [])

  // Closet category filter
  const [category, setCategory] = useState('All items')
  const [uploaded, setUploaded] = useState([])

  // Keep track of deleted items in browser storage
  const [deleted, setDeleted] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('wardrobe-deleted-items') || '[]'
      )
    } catch {
      return []
    }
  })

  // Upload and status state
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  // Clothing name editing
  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')

  // File upload and pending image state
  const fileInput = useRef(null)
  const [pendingFiles, setPendingFiles] = useState([])
  const [pendingIndex, setPendingIndex] = useState(0)
  const [pendingName, setPendingName] = useState('')

  // Load older browser-stored clothing images
  useEffect(() => {
    uploadedClosetStore('read')
      .then(setUploaded)
      .catch(() => setStatus('Saved images could not be loaded in this browser.'))
  }, [])

  const categories = [
    'All items',
    'Top',
    'Overtop',
    'Bottom',
    'Shoes',
    'Accessories',
    'Headwear'
  ]

  const databaseItems = articles.map(mapArticle)

  const items = [...databaseItems, ...uploaded]
    .filter(item => !deleted.includes(item.id))

  const visible =
    category === 'All items'
      ? items
      : items.filter(item => item.category === category)

  // Loading and error states
  if (loadingArticles) {
    return <div className="closet-loading">Loading your closet...</div>
  }

  if (articleError) {
    return <div className="closet-error">{articleError}</div>
  }

  // Select a closet category
  function selectCategory(nextCategory) {
    setCategory(nextCategory)
  }

  // Remove a clothing item
  async function deleteItem(item) {
    const next = [...deleted, item.id]

    try {
      localStorage.setItem(
        'wardrobe-deleted-items',
        JSON.stringify(next)
      )
      setDeleted(next)

      if (item.source) {
        await uploadedClosetStore('delete', [item])

        setUploaded(previous =>
          previous.filter(saved => saved.id !== item.id)
        )
      }

      setStatus(`${item.name} deleted.`)
    } catch {
      setStatus('This item could not be deleted. Browser storage is unavailable.')
    }
  }

  // Upload clothing image for AI analysis and database storage
  async function savePendingImage(event) {
    event.preventDefault()

    const name = pendingName.trim()
    const file = pendingFiles[pendingIndex]

    if (!file || busy) return

    setBusy(true)

    try {
      // Category is intentionally omitted.
      // The backend AI analysis determines the clothing category.
      const savedArticle = await uploadArticle(file, {
        ...(name ? { Name: name.slice(0, 100) } : {})
      })

      console.log('Backend returned article:', savedArticle)

      setArticles(previous => [...previous, savedArticle])
      setPendingAnalysisIds(previous => [...previous, savedArticle.articleId])

      const displayName = savedArticle.name || name || 'Clothing item'
      setStatus(`${displayName} uploaded successfully. AI analysis is processing in the background.`) 

      // Move to the next image if multiple files were selected
      if (pendingIndex + 1 < pendingFiles.length) {
        setPendingIndex(previous => previous + 1)
        setPendingName('')
      } else {
        cancelNaming()
      }
    } catch (error) {
      console.error('Clothing upload failed:', error)
      setStatus(error.message || 'Upload failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  // Open the naming window after selecting images
  function upload(event) {
    const files = Array.from(event.target.files || [])
    event.target.value = ''

    if (!files.length) return

    if (files.some(file => !file.type.startsWith('image/'))) {
      setStatus('Please choose image files.')
      return
    }

    setPendingFiles(files)
    setPendingIndex(0)
    setPendingName('')
    setStatus('')
  }

  // Close the naming window and clear pending images
  function cancelNaming() {
    setPendingFiles([])
    setPendingIndex(0)
    setPendingName('')
  }

  return (
    <section className="closet-layout">
      {/* Sidebar categories */}
      <aside className="closet-sidebar">
        <nav aria-label="Clothing categories">
          {categories.map(label => (
            <button
              key={label}
              type="button"
              className={category === label ? 'selected' : ''}
              aria-pressed={category === label}
              onClick={() => selectCategory(label)}
            >
              <span>{label}</span>

              <span className="category-count">
                {label === 'All items'
                  ? items.length
                  : items.filter(item => item.category === label).length}
              </span>
            </button>
          ))}
        </nav>
      </aside>

      {/* Main closet content */}
      <section className="closet-items">
        <div className="closet-heading">
          <div>
            <h1>
              {category === 'All items' ? 'Your items' : category}
            </h1>

            <p>
              {visible.length} {visible.length === 1 ? 'item' : 'items'}
            </p>
          </div>

          {/* Upload button */}
          <div className="closet-upload">
            <button
              type="button"
              className="generate-outfit"
              disabled={busy}
              onClick={() => fileInput.current.click()}
            >
              <Icon name="plus" size={18} />
              {busy ? 'Uploading…' : 'Upload images'}
            </button>

            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={upload}
            />
          </div>
        </div>

        {/* Upload status message */}
        <p className="closet-upload-status" role="status">
          {status}
        </p>

        {/* Upload naming dialog */}
        {pendingFiles.length > 0 && (
          <div
            className="item-name-overlay"
            onMouseDown={event => {
              if (event.target === event.currentTarget && !busy) {
                cancelNaming()
              }
            }}
          >
            <form
              className="item-name-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="item-name-title"
              onSubmit={savePendingImage}
            >
              <h2 id="item-name-title">Name your clothing item</h2>

              <p>
                Image {pendingIndex + 1} of {pendingFiles.length}
              </p>

              {/* Optional item name */}
              <input
                autoFocus
                aria-label="Item name (optional)"
                placeholder="e.g. Black Jeans (optional)"
                value={pendingName}
                onChange={event => setPendingName(event.target.value)}
                maxLength={100}
              />

              <div className="item-name-actions">
                <button
                  type="submit"
                  className="generate-outfit"
                  disabled={busy}
                >
                  {busy ? 'Uploading & analyzing…' : 'Upload item'}
                </button>

                <button
                  type="button"
                  onClick={cancelNaming}
                  disabled={busy}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Edit clothing name dialog */}
        {editingId && (
          <form
            className="clothing-name-editor"
            onSubmit={event => {
              event.preventDefault()
              const item = uploaded.find(saved => saved.id === editingId)
              if (item) saveClothingName(item)
            }}
          >
            <label htmlFor="edit-clothing-name">Edit clothing name</label>

            <input
              id="edit-clothing-name"
              value={editName}
              maxLength={100}
              onChange={event => setEditName(event.target.value)}
              required
            />

            <button type="submit">Save</button>

            <button
              type="button"
              onClick={() => setEditingId(null)}
            >
              Cancel
            </button>
          </form>
        )}

        {/* Clothing grid or empty state */}
        {visible.length ? (
          <div className="closet-item-grid">
            {visible.map(item => (
              <ClosetItem
                key={item.id}
                item={item}
                onDelete={() => deleteItem(item)}
                isFavorite={favorites.some(saved => saved.id === item.id)}
                onFavorite={() => toggleFavorite(item)}
                onEdit={
                  item.source
                    ? () => {
                        setEditingId(item.id)
                        setEditName(item.name)
                      }
                    : undefined
                }
              />
            ))}
          </div>
        ) : (
          <div className="closet-empty">
            <h2>
              {category === 'All items'
                ? 'Your closet is empty'
                : `No ${category.toLowerCase()} yet`}
            </h2>

            <p>Upload images to add items here.</p>
          </div>
        )}
      </section>
    </section>
  )
}

export default Closet
