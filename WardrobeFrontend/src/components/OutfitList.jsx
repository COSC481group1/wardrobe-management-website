
import React, { useState, useEffect } from 'react'
import ClosetItem from './ClosetItem'
import {
  getArticles,
  getOutfits,
  deleteOutfit,
  createOutfit
} from '../api/wardrobe'
import { mapArticle } from '../utils/mapArticle'

// Show the list of outfits the user has created
export default function OutfitList({ favorites = [], toggleFavorite }) {
  const [outfits, setOutfits] = useState([])
  const [articles, setArticles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [deletingOutfitId, setDeletingOutfitId] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [outfitToDelete, setOutfitToDelete] = useState(null)

  const emptyOutfitForm = {
    name: '',
    description: '',
    headId: '',
    overShirtId: '',
    underShirtId: '',
    legsId: '',
    shoeId: '',
    miscIds: []
  }

  const [showCreateForm, setShowCreateForm] = useState(false)
  const [outfitForm, setOutfitForm] = useState(emptyOutfitForm)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')

  // Load saved outfits and the closet articles they refer to
  useEffect(() => {
    let active = true

    Promise.all([getOutfits(), getArticles()])
      .then(([outfitData, articleData]) => {
        if (!active) return

        console.log(
          'FULL OUTFIT OBJECT:',
          JSON.stringify(outfitData[0], null, 2)
        )

        console.log('OUTFIT API RESPONSE:', outfitData)
        console.log('ARTICLE API RESPONSE:', articleData)

        setOutfits(outfitData)
        setArticles(articleData)
      })
      .catch(err => {
        console.error('Failed to load outfits:', err)

        if (active) {
          setError(err.message || 'Could not load your outfits.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  // Turn an outfit's article IDs into closet cards
  function itemsFor(outfit) {
    const articleIds = [
      outfit.headId,
      outfit.overShirtId,
      outfit.underShirtId,
      outfit.legsId,
      outfit.shoeId,
      ...(outfit.miscIds ?? [])
    ]
      .map(Number)
      .filter(id => id > 0)

    return articleIds
      .map(id => {
        const article = articles.find(
          article => Number(article.articleId) === id
        )

        return article ? mapArticle(article) : null
      })
      .filter(Boolean)
  }

  // Get wardrobe articles belonging to a particular category
  function articlesForCategory(category) {
    return articles.filter(
      article =>
        String(article.category).toLowerCase() === category.toLowerCase()
    )
  }

  // Update a normal form field
  function handleFormChange(event) {
    const { name, value } = event.target

    setOutfitForm(current => ({
      ...current,
      [name]: value
    }))
  }

  // Add or remove miscellaneous items
  function handleMiscChange(articleId, checked) {
    setOutfitForm(current => ({
      ...current,
      miscIds: checked
        ? [...current.miscIds, articleId]
        : current.miscIds.filter(id => id !== articleId)
    }))
  }

  // Save the new outfit
  async function handleCreateOutfit(event) {
    event.preventDefault()

    if (!outfitForm.name.trim()) {
      setCreateError('Please enter an outfit name.')
      return
    }

    setCreating(true)
    setCreateError('')

    const newOutfit = {
      name: outfitForm.name.trim(),
      description: outfitForm.description.trim(),
      headId: Number(outfitForm.headId) || 0,
      overShirtId: Number(outfitForm.overShirtId) || 0,
      underShirtId: Number(outfitForm.underShirtId) || 0,
      legsId: Number(outfitForm.legsId) || 0,
      shoeId: Number(outfitForm.shoeId) || 0,
      miscIds: outfitForm.miscIds.map(Number)
    }

    try {
      await createOutfit(newOutfit)

      // Reload outfits so the page displays the saved database record
      const updatedOutfits = await getOutfits()
      setOutfits(updatedOutfits)

      setOutfitForm(emptyOutfitForm)
      setShowCreateForm(false)
    } catch (err) {
      console.error('Failed to create outfit:', err)
      setCreateError(err.message || 'Could not create your outfit.')
    } finally {
      setCreating(false)
    }
  }

  // Delete a saved outfit
async function handleDelete(outfit) {
  const outfitId = Number(outfit.outfitId ?? outfit.id)

  if (!outfitId) {
    setDeleteError('Could not identify this outfit.')
    return
  }

  setDeletingOutfitId(outfitId)
  setDeleteError('')

  try {
    await deleteOutfit(outfitId)

    setOutfits(current =>
      current.filter(item => Number(item.outfitId) !== outfitId)
    )

    setOutfitToDelete(null)
  } catch (err) {
    console.error('Failed to delete outfit:', err)
    setDeleteError(err.message || 'Could not delete this outfit.')
  } finally {
    setDeletingOutfitId(null)
  }
}

  if (loading) {
    return <div className="closet-loading">Loading your outfits...</div>
  }

  if (error) {
    return <div className="closet-error">{error}</div>
  }

  return (
    <section className="outfits-list-page">
      <div className="outfits-page-header">
  <div className="outfits-page-title">
    <h1>Your outfits</h1>
    <p className="outfit-count">
      {outfits.length} {outfits.length === 1 ? 'outfit' : 'outfits'}
    </p>
  </div>

  <button
        className="create-outfit-button"
        onClick={() => {
            setShowCreateForm(true)
            setCreateError('')
        }}
        >
        + Create Outfit
        </button>
      </div>

      {showCreateForm && (
  <div
    className="create-outfit-modal-overlay"
    onClick={() => {
      if (!creating) setShowCreateForm(false)
    }}
  >
    <div
      className="create-outfit-modal"
      onClick={event => event.stopPropagation()}
    >
      <div className="create-outfit-modal-header">
        <h2>Create a New Outfit</h2>

        <button
          type="button"
          className="close-modal-button"
          onClick={() => setShowCreateForm(false)}
          disabled={creating}
          aria-label="Close"
        >
          ×
        </button>
      </div>

      <form
        className="create-outfit-form"
        onSubmit={handleCreateOutfit}
      >
        {createError && (
          <p className="closet-error">{createError}</p>
        )}

        <label>
          Outfit Name
          <input
            type="text"
            name="name"
            value={outfitForm.name}
            onChange={handleFormChange}
            placeholder="e.g. Casual Winter Outfit"
            required
          />
        </label>

        <label>
          Description
          <textarea
            name="description"
            value={outfitForm.description}
            onChange={handleFormChange}
            placeholder="Describe your outfit..."
            rows="3"
          />
        </label>

        <div className="create-outfit-fields">
          {[
            { label: 'Headwear', category: 'Headwear', field: 'headId' },
            { label: 'Outer Layer', category: 'Overtop', field: 'overShirtId' },
            { label: 'Under Layer', category: 'Undertop', field: 'underShirtId' },
            { label: 'Bottoms', category: 'Bottom', field: 'legsId' },
            { label: 'Shoes', category: 'Shoe', field: 'shoeId' }
          ].map(slot => (
            <label key={slot.field}>
              {slot.label}

              <select
                name={slot.field}
                value={outfitForm[slot.field]}
                onChange={handleFormChange}
              >
                <option value="">None selected</option>

                {articlesForCategory(slot.category).map(article => (
                  <option
                    key={article.articleId}
                    value={article.articleId}
                  >
                    {article.name || `Article ${article.articleId}`}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>

        <div className="misc-outfit-selection">
  <div className="misc-selection-header">
    <h3>Additional Items</h3>
    <span>
      {outfitForm.miscIds.length} selected
    </span>
  </div>

  <p className="misc-selection-description">
    Select accessories or other items to complete your outfit.
  </p>

  {articlesForCategory('Misc').length ? (
    <div className="misc-selection-grid">
      {articlesForCategory('Misc').map(article => {
        const articleId = Number(article.articleId)
        const selected = outfitForm.miscIds.includes(articleId)

        return (
          <label
            key={articleId}
            className={`misc-selection-item ${
              selected ? 'selected' : ''
            }`}
          >
            <input
              type="checkbox"
              checked={selected}
              onChange={event =>
                handleMiscChange(articleId, event.target.checked)
              }
            />

            <span className="misc-selection-check">
              {selected ? '✓' : '+'}
            </span>

            <span className="misc-selection-name">
              {article.name || `Article ${articleId}`}
            </span>
          </label>
        )
      })}
    </div>
  ) : (
    <p className="misc-empty-message">
      No miscellaneous items in your closet yet.
    </p>
  )}
</div>

        <div className="create-outfit-form-actions">
          <button
            type="button"
            className="cancel-outfit-button"
            onClick={() => setShowCreateForm(false)}
            disabled={creating}
          >
            Cancel
          </button>

          <button
            type="submit"
            className="save-outfit-button"
            disabled={creating}
          >
            {creating ? 'Saving...' : 'Save Outfit'}
          </button>
        </div>
      </form>
    </div>
  </div>
)}

      {deleteError && !outfitToDelete && (
  <p className="closet-error">{deleteError}</p>
)}

{outfitToDelete && (
  <div
    className="delete-outfit-modal-overlay"
    onClick={() => {
      if (!deletingOutfitId) {
        setOutfitToDelete(null)
        setDeleteError('')
      }
    }}
  >
    <div
      className="delete-outfit-modal"
      onClick={event => event.stopPropagation()}
    >
      <div className="delete-outfit-modal-icon">
        !
      </div>

      <h2>Delete Outfit?</h2>

      <p>
        Are you sure you want to delete{' '}
        <strong>{outfitToDelete.name}</strong>?
      </p>

      <p className="delete-outfit-warning">
        This action cannot be undone.
      </p>

      {deleteError && (
        <p className="closet-error">{deleteError}</p>
      )}

      <div className="delete-outfit-modal-actions">
        <button
          className="cancel-delete-button"
          onClick={() => {
            setOutfitToDelete(null)
            setDeleteError('')
          }}
          disabled={deletingOutfitId !== null}
        >
          Cancel
        </button>

        <button
          className="confirm-delete-button"
          onClick={() => handleDelete(outfitToDelete)}
          disabled={deletingOutfitId !== null}
        >
          {deletingOutfitId !== null
            ? 'Deleting...'
            : 'Delete Outfit'}
        </button>
      </div>
    </div>
  </div>
)}

      {outfits.length ? (
        outfits.map((outfit, index) => {
          const items = itemsFor(outfit)

          return (
            <article
              className="saved-outfit"
              key={outfit.outfitId ?? outfit.id ?? index}
            >
              <div className="saved-outfit-header">
                <h2>{outfit.name || `Outfit ${index + 1}`}</h2>

               <button
                className="delete-outfit-button"
                onClick={() => {
                    setDeleteError('')
                    setOutfitToDelete(outfit)
                }}
                >
                Delete
                </button>
              </div>

              {items.length ? (
                <div className="closet-item-grid">
                  {items.map(item => (
                    <ClosetItem
                      key={item.id}
                      item={item}
                      isFavorite={favorites.some(
                        saved => saved.id === item.id
                      )}
                      onFavorite={
                        toggleFavorite
                          ? () => toggleFavorite(item)
                          : undefined
                      }
                    />
                  ))}
                </div>
              ) : (
                <p>This outfit has no items.</p>
              )}
            </article>
          )
        })
      ) : (
        <div className="closet-empty">
          <h2>No outfits yet</h2>
          <p>Outfits you create will appear here.</p>
        </div>
      )}
    </section>
  )
}
