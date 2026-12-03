
import { useCallback, useEffect, useState } from 'react'

import {
  getWeather,
  readDefaultLocation
} from '../weather'

import {
  getRecommendation,
  createOutfit
} from '../api/wardrobe'

import { mapArticle } from '../utils/mapArticle'

import ClosetItem from './ClosetItem'

const categoryNames = {
  Headwear: 'Headwear',
  Undertop: 'Base layer',
  Overtop: 'Outer layer',
  Bottom: 'Bottom',
  Shoe: 'Shoes',
  Misc: 'Accessories'
}

const numericCategories = [
  'Headwear',
  'Undertop',
  'Overtop',
  'Bottom',
  'Shoe',
  'Misc'
]

function normalizeCategory(category) {
  return typeof category === 'number'
    ? numericCategories[category]
    : category
}

function getCategoryName(category) {
  const value = normalizeCategory(category)
  return categoryNames[value] || value || 'Clothing'
}

function RecommendedOutfit({ favorites = [], toggleFavorite }) {
  const [recommendation, setRecommendation] = useState(null)
  const [weather, setWeather] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [saveModalOpen, setSaveModalOpen] = useState(false)
  const [outfitName, setOutfitName] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveMessage, setSaveMessage] = useState('')

  const loadRecommendation = useCallback(async () => {
    setLoading(true)
    setError('')
    setSaveMessage('')

    try {
      const place = readDefaultLocation()

      if (!place) {
        throw new Error('Please set your weather location in Profile.')
      }

      const currentWeather = await getWeather(place)
      const result = await getRecommendation(currentWeather)

      setWeather(currentWeather)
      setRecommendation(result)
    } catch (err) {
      console.error('Failed to load outfit recommendation:', err)
      setError(
        err.message || 'We could not generate an outfit. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRecommendation()
  }, [loadRecommendation])

  // Deduplicate articles because a dress can fill both top and bottom slots.
  const displayedItems = []
  const seenArticles = new Set()

  for (const item of recommendation?.items || []) {
    if (!item.article) continue

    const articleId = item.article.articleId

    if (seenArticles.has(articleId)) continue

    seenArticles.add(articleId)

    const category = normalizeCategory(item.article.category)

    const article = mapArticle({
      ...item.article,
      category
    })

    displayedItems.push({
      ...article,
      recommendationCategory: getCategoryName(item.category),
      reasons: item.reasons || [],
      notes: item.notes || []
    })
  }

  // Build the outfit payload using the original recommendation slots.
  // This preserves dresses that fill both the top and bottom slots.
  function buildOutfitPayload(name) {
    const items = recommendation?.items || []

    function getArticleId(category) {
        const matchingItem = items.find(
        item =>
            normalizeCategory(item.category) === category &&
            item.article
        )

        return matchingItem?.article?.articleId ?? 0
    }

    const miscIds = items
        .filter(
        item =>
            normalizeCategory(item.category) === 'Misc' &&
            item.article
        )
        .map(item => item.article.articleId)

    return {
        name: name.trim(),
        description: 'Created from a weather-based outfit recommendation.',
        headId: getArticleId('Headwear'),
        overShirtId: getArticleId('Overtop'),
        underShirtId: getArticleId('Undertop'),
        legsId: getArticleId('Bottom'),
        shoeId: getArticleId('Shoe'),
        miscIds: [...new Set(miscIds)]
    }
    }

  async function handleSaveOutfit(event) {
    event.preventDefault()

    const trimmedName = outfitName.trim()

    if (!trimmedName) {
      setSaveError('Please enter an outfit name.')
      return
    }

    setSaving(true)
    setSaveError('')

    try {
      const outfit = buildOutfitPayload(trimmedName)

      await createOutfit(outfit)

      setSaveMessage(`"${trimmedName}" was saved to your outfits.`)
      setOutfitName('')
      setSaveModalOpen(false)
    } catch (err) {
      console.error('Failed to save recommended outfit:', err)
      setSaveError(
        err.message || 'Could not save this outfit. Please try again.'
      )
    } finally {
      setSaving(false)
    }
  }

  const hasRecommendedItems = (recommendation?.items || [])
    .some(item => item.article)

  return (
    <section className="recommended-outfit">
      <div className="recommended-outfit-heading">
        <div>
          <span className="recommended-eyebrow">
            YOUR DAILY EDIT
          </span>

          <h2>Today's recommended outfit</h2>

          {weather && (
            <p className="recommended-weather">
              {Math.round(weather.temperature)}°F
              {' · Feels like '}
              {Math.round(weather.feelsLike)}°F
              {' · '}
              {weather.rain == null
                ? 'Rain chance unavailable'
                : `${Math.round(weather.rain)}% chance of rain`}
            </p>
          )}
        </div>

        <div className="recommended-actions">
          <button
            type="button"
            className="recommended-save"
            onClick={() => {
              setSaveError('')
              setOutfitName('')
              setSaveModalOpen(true)
            }}
            disabled={loading || !hasRecommendedItems}
          >
            <span aria-hidden="true">♡</span>
            Save Outfit
          </button>

          <button
            type="button"
            className="recommended-refresh"
            onClick={loadRecommendation}
            disabled={loading}
          >
            <span aria-hidden="true">↻</span>
            Refresh
          </button>
        </div>
      </div>

      {saveMessage && (
        <p className="recommended-save-success" role="status">
          {saveMessage}
        </p>
      )}

      {loading ? (
        <div className="recommended-message" role="status">
          <span className="recommended-spinner" />
          Finding the best pieces for today's weather...
        </div>
      ) : error ? (
        <div className="recommended-message recommended-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={loadRecommendation}>
            Try again
          </button>
        </div>
      ) : (
        <>
          {displayedItems.length === 0 ? (
            <div className="recommended-message">
              Your wardrobe doesn't have enough suitable items to build an
              outfit yet. Add some clothing to your closet and try again.
            </div>
          ) : (
            <div className="recommended-items">
              {displayedItems.map(item => {
                const favoriteId = item.id
                const isFavorite = favorites.some(
                  saved => saved.id === favoriteId
                )

                return (
                  <div className="recommended-item" key={item.articleId}>
                    <div className="recommended-item-category">
                      {item.recommendationCategory}
                    </div>

                    <ClosetItem
                      item={item}
                      isFavorite={isFavorite}
                      onFavorite={
                        toggleFavorite
                          ? () => toggleFavorite(item)
                          : undefined
                      }
                    />

                    {item.reasons.length > 0 && (
                      <p className="recommended-reasons">
                        {item.reasons.join(' ')}
                      </p>
                    )}

                    {item.notes.length > 0 && (
                      <p className="recommended-notes">
                        {item.notes.join(' ')}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <p className="recommended-completeness">
            {recommendation.complete
              ? 'Your outfit is complete.'
              : 'Some outfit categories are missing from your closet.'}
          </p>
        </>
      )}

      {/* Save outfit popup */}
      {saveModalOpen && (
        <div
          className="save-outfit-overlay"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !saving) {
              setSaveModalOpen(false)
            }
          }}
        >
          <form
            className="save-outfit-modal"
            onSubmit={handleSaveOutfit}
            role="dialog"
            aria-modal="true"
            aria-labelledby="save-outfit-title"
          >
            <button
              type="button"
              className="save-outfit-close"
              aria-label="Close"
              disabled={saving}
              onClick={() => setSaveModalOpen(false)}
            >
              ×
            </button>

            <span className="recommended-eyebrow">
              YOUR WARDROBE
            </span>

            <h2 id="save-outfit-title">Save this outfit</h2>

            <p>
              Give your recommended outfit a name so you can find it
              later in your saved outfits.
            </p>

            <label htmlFor="recommended-outfit-name">
              Outfit name
            </label>

            <input
              id="recommended-outfit-name"
              type="text"
              value={outfitName}
              onChange={event => setOutfitName(event.target.value)}
              placeholder="e.g. Cozy Winter Look"
              maxLength={60}
              autoFocus
              required
            />

            {saveError && (
              <p className="save-outfit-error" role="alert">
                {saveError}
              </p>
            )}

            <div className="save-outfit-actions">
              <button
                type="button"
                className="save-outfit-cancel"
                disabled={saving}
                onClick={() => setSaveModalOpen(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="save-outfit-confirm"
                disabled={saving || !outfitName.trim()}
              >
                {saving ? 'Saving...' : 'Save Outfit'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  )
}

export default RecommendedOutfit
