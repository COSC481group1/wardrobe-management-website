import React, { useState, useEffect, useRef } from 'react'
import ClosetItem from './ClosetItem'
import Icon from './Icon'
import { getArticles, uploadArticle, updateArticle, deleteArticle } from '../api/wardrobe'
import { mapArticle } from '../utils/mapArticle'
import { uploadedClosetStore } from '../utils/uploadedClosetStore'

// Convert UI category names back to the names the backend uses
const BACKEND_CATEGORY = {
  Top: 'Undertop',
  Overtop: 'Overtop',
  Bottom: 'Bottom',
  Shoes: 'Shoe',
  Headwear: 'Headwear',
  Accessories: 'Misc'
}

const MAX_POLL_ATTEMPTS = 20

export function Closet({ favorites, toggleFavorite }) {
  const [articles, setArticles] = useState([])
  const [pendingAnalysisIds, setPendingAnalysisIds] = useState([])
  const [loadingArticles, setLoadingArticles] = useState(true)
  const [articleError, setArticleError] = useState('')

  const pollAttempts = useRef({})

  const [category, setCategory] = useState('All items')
  const [uploaded, setUploaded] = useState([])

  const [deleted, setDeleted] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('wardrobe-deleted-items') || '[]')
    } catch {
      return []
    }
  })

  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)

  const [editingId, setEditingId] = useState(null)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editPalette, setEditPalette] = useState('')
  const [editCategory, setEditCategory] = useState('Top')

  const [confirmDelete, setConfirmDelete] = useState(null)

  const fileInput = useRef(null)
  const [pendingFiles, setPendingFiles] = useState([])
  const [pendingIndex, setPendingIndex] = useState(0)
  const [pendingName, setPendingName] = useState('')
  const [pendingDescription, setPendingDescription] = useState('')
  const [pendingPalette, setPendingPalette] = useState('')
  const [pendingCategory, setPendingCategory] = useState('')
  const [pendingPreview, setPendingPreview] = useState('')

  // Poll the backend while newly uploaded articles are being analyzed
  useEffect(() => {
    if (pendingAnalysisIds.length === 0) return

    const interval = setInterval(async () => {
      try {
        const data = await getArticles()
        setArticles(data)

        const stillPending = pendingAnalysisIds.filter(id => {
          pollAttempts.current[id] = (pollAttempts.current[id] || 0) + 1
          if (pollAttempts.current[id] >= MAX_POLL_ATTEMPTS) return false

          const article = data.find(item => item.articleId === id)

          if (!article) return true

          return (
            article.category === 'Misc' ||
            !article.description ||
            !article.palette ||
            !article.tags ||
            article.tags.length === 0
          )
        })

        if (stillPending.length === 0) {
          setStatus('AI analysis complete.')
        }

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
      .then(data => setArticles(data))
      .catch(error => {
        console.error('Failed to load articles:', error)
        setArticleError(error.message)
      })
      .finally(() => setLoadingArticles(false))
  }, [])

  // Load older browser-stored clothing images
  useEffect(() => {
    uploadedClosetStore('read')
      .then(setUploaded)
      .catch(() => setStatus('Saved images could not be loaded in this browser.'))
  }, [])

  // Create and clean up the selected image preview URL
  useEffect(() => {
    const file = pendingFiles[pendingIndex]

    if (!file) {
      setPendingPreview('')
      return
    }

    const previewUrl = URL.createObjectURL(file)
    setPendingPreview(previewUrl)

    return () => URL.revokeObjectURL(previewUrl)
  }, [pendingFiles, pendingIndex])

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

  const items = [...databaseItems, ...uploaded].filter(
    item => !deleted.includes(item.id)
  )

  const visible =
    category === 'All items'
      ? items
      : items.filter(item => item.category === category)

  if (loadingArticles) {
    return <div className="closet-loading">Loading your closet...</div>
  }

  if (articleError) {
    return (
      <div className="closet-error">
        <p>{articleError}</p>
        <button type="button" onClick={() => window.location.reload()}>
          Retry
        </button>
      </div>
    )
  }

  function selectCategory(nextCategory) {
    setCategory(nextCategory)
  }

  
async function deleteItem(item) {
  try {
    if (item.articleId) {
      await deleteArticle(item.articleId)
      setArticles(previous =>
        previous.filter(article => article.articleId !== item.articleId)
      )
      setPendingAnalysisIds(previous =>
        previous.filter(id => id !== item.articleId)
      )
    } else {
      const next = [...deleted, item.id]
      localStorage.setItem('wardrobe-deleted-items', JSON.stringify(next))
      setDeleted(next)

      if (item.source) {
        await uploadedClosetStore('delete', [item])
        setUploaded(previous => previous.filter(saved => saved.id !== item.id))
      }
    }

    // Remove the deleted item from Favorites too.
    if (favorites.some(saved => saved.id === item.id)) {
      toggleFavorite(item)
    }

    setStatus(`${item.name} deleted.`)
  } catch (error) {
    console.error('Delete failed:', error)
    setStatus(error.message || 'This item could not be deleted.')
  }
}


  function startEditing(item) {
    setEditingId(item.id)
    setEditName(item.name || '')
    setEditDescription(item.description || '')
    setEditPalette(item.palette || '')
    setEditCategory(item.category || 'Top')
  }

  async function saveClothingDetails(event) {
    event.preventDefault()

    const name = editName.trim()
    if (!name) {
      setStatus('Please enter a clothing name.')
      return
    }

    const item = items.find(i => i.id === editingId)
    if (!item) return

    const fields = {
      name: name.slice(0, 100),
      description: editDescription.trim().slice(0, 300),
      palette: editPalette.trim().slice(0, 100),
      category: editCategory
    }

    setBusy(true)
    try {
      if (item.articleId) {
        const backendFields = {
          ...fields,
          category: BACKEND_CATEGORY[fields.category] || 'Misc'
        }
        await updateArticle(item.articleId, backendFields)
        setArticles(previous =>
          previous.map(article =>
            article.articleId === item.articleId
              ? { ...article, ...backendFields }
              : article
          )
        )
      } else {
        const updated = { ...item, ...fields }
        await uploadedClosetStore('write', [updated])
        setUploaded(previous =>
          previous.map(saved => (saved.id === item.id ? updated : saved))
        )
      }

            // Update the matching favorite with the edited clothing details.
      if (favorites.some(saved => saved.id === item.id)) {
        toggleFavorite({
          ...item,
          ...fields
        })
      }

      setEditingId(null)
      setStatus(`${fields.name} updated.`)
    } catch (error) {
      console.error('Update failed:', error)
      setStatus(error.message || 'Could not save the updated details.')
    } finally {
      setBusy(false)
    }
  }

  async function savePendingImage(event) {
    event.preventDefault()

    const name = pendingName.trim()
    const file = pendingFiles[pendingIndex]

    if (!file || busy) return

    setBusy(true)

    try {
      const description = pendingDescription.trim()
      const palette = pendingPalette.trim()

      const savedArticle = await uploadArticle(file, {
        ...(name ? { Name: name.slice(0, 100) } : {}),
        ...(description ? { Description: description.slice(0, 300) } : {}),
        ...(palette ? { Palette: palette.slice(0, 100) } : {}),
        ...(pendingCategory
          ? { Category: BACKEND_CATEGORY[pendingCategory] }
          : {})
      })

      setArticles(previous => [...previous, savedArticle])
      setPendingAnalysisIds(previous => [...previous, savedArticle.articleId])

      const displayName = savedArticle.name || name || 'Clothing item'
      setStatus(
        `${displayName} uploaded successfully. AI analysis is processing in the background.`
      )

      if (pendingCategory) setCategory(pendingCategory)

      if (pendingIndex + 1 < pendingFiles.length) {
        setPendingIndex(previous => previous + 1)
        setPendingName('')
        setPendingDescription('')
        setPendingPalette('')
        setPendingCategory('')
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
    setPendingDescription('')
    setPendingPalette('')
    setPendingCategory('')
    setStatus('')
  }

  function cancelNaming() {
    setPendingFiles([])
    setPendingIndex(0)
    setPendingName('')
    setPendingDescription('')
    setPendingPalette('')
    setPendingCategory('')
    setPendingPreview('')
  }

  return (
    <section className="closet-layout">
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

      <section className="closet-items">
        <div className="closet-heading">
          <div>
            <h1>{category === 'All items' ? 'Your items' : category}</h1>
            <p>
              {visible.length} {visible.length === 1 ? 'item' : 'items'}
            </p>
          </div>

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
              {/* Selected image preview */}
              {pendingPreview && (
                <div className="upload-image-preview">
                  <img
                    src={pendingPreview}
                    alt={`Preview of ${pendingFiles[pendingIndex]?.name || 'uploaded clothing'}`}
                  />
                </div>
              )}

              <h2 id="item-name-title">Add item details</h2>

              <p>
                Image {pendingIndex + 1} of {pendingFiles.length}
              </p>

              <p className="settings-help">
                Everything is optional. Leave a field blank and the AI will
                fill it in.
              </p>

              <label htmlFor="upload-item-name">Name</label>
              <input
                id="upload-item-name"
                autoFocus
                placeholder="e.g. Black Jeans"
                value={pendingName}
                onChange={event => setPendingName(event.target.value)}
                maxLength={100}
              />

              <label htmlFor="upload-item-description">Description</label>
              <input
                id="upload-item-description"
                placeholder="e.g. Soft cotton, relaxed fit"
                value={pendingDescription}
                onChange={event => setPendingDescription(event.target.value)}
                maxLength={300}
              />

              <label htmlFor="upload-item-palette">Palette</label>
              <input
                id="upload-item-palette"
                placeholder="e.g. Navy, white, gold"
                value={pendingPalette}
                onChange={event => setPendingPalette(event.target.value)}
                maxLength={100}
              />

              <label htmlFor="upload-item-category">Category</label>
              <select
                id="upload-item-category"
                value={pendingCategory}
                onChange={event => setPendingCategory(event.target.value)}
              >
                <option value="">Not selected (let AI decide)</option>
                {categories.slice(1).map(label => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </select>

              <div className="item-name-actions">
                <button
                  type="submit"
                  className="generate-outfit"
                  disabled={busy}
                >
                  {busy ? 'Uploading & analyzing…' : 'Upload item'}
                </button>

                <button type="button" onClick={cancelNaming} disabled={busy}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Edit item dialog */}
        {editingId && (
          <div
            className="item-name-overlay"
            onMouseDown={event => {
              if (event.target === event.currentTarget && !busy) {
                setEditingId(null)
              }
            }}
          >
            <form
              className="item-name-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-item-title"
              onSubmit={saveClothingDetails}
            >
              <h2 id="edit-item-title">Edit item</h2>

              <label htmlFor="edit-item-name">Name</label>
              <input
                id="edit-item-name"
                autoFocus
                value={editName}
                maxLength={100}
                onChange={event => setEditName(event.target.value)}
                required
              />

              <label htmlFor="edit-item-description">Description</label>
              <input
                id="edit-item-description"
                value={editDescription}
                maxLength={300}
                onChange={event => setEditDescription(event.target.value)}
                placeholder="e.g. Soft cotton, relaxed fit"
              />

              <label htmlFor="edit-item-palette">Palette</label>
              <input
                id="edit-item-palette"
                value={editPalette}
                maxLength={100}
                onChange={event => setEditPalette(event.target.value)}
                placeholder="e.g. Navy, white, gold"
              />

              <label htmlFor="edit-item-category">Category</label>
              <select
                id="edit-item-category"
                value={editCategory}
                onChange={event => setEditCategory(event.target.value)}
              >
                {categories.slice(1).map(label => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
              </select>

              <div className="item-name-actions">
                <button
                  type="submit"
                  className="generate-outfit"
                  disabled={busy}
                >
                  {busy ? 'Saving…' : 'Save changes'}
                </button>

                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  disabled={busy}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Delete confirmation dialog */}
        {confirmDelete && (
          <div
            className="item-name-overlay"
            onMouseDown={event => {
              if (event.target === event.currentTarget) {
                setConfirmDelete(null)
              }
            }}
          >
            <div
              className="item-name-dialog"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-delete-title"
            >
              <h2 id="confirm-delete-title">Are you sure?</h2>

              <p>
                {confirmDelete.name} will be deleted from your closet. This
                can't be undone.
              </p>

              <div className="item-name-actions">
                <button
                  type="button"
                  autoFocus
                  onClick={() => setConfirmDelete(null)}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="generate-outfit"
                  onClick={() => {
                    const item = confirmDelete
                    setConfirmDelete(null)
                    deleteItem(item)
                  }}
                >
                  Yes, delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Clothing grid or empty state */}
        {visible.length ? (
          <div className="closet-item-grid">
            {visible.map(item => (
              <ClosetItem
                key={item.id}
                item={item}
                onDelete={() => setConfirmDelete(item)}
                isFavorite={favorites.some(saved => saved.id === item.id)}
                onFavorite={() => toggleFavorite(item)}
                onEdit={() => startEditing(item)}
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
