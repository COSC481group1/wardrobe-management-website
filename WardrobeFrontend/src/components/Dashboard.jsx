
import React, { useState, useEffect } from 'react'
import { CgProfile } from 'react-icons/cg'
import { CiHeart } from 'react-icons/ci'

import { readDefaultLocation } from '../weather'
import { getArticles } from '../api/wardrobe'

import Icon from './Icon'
import RecommendedOutfit from './RecommendedOutfit'
import HomeThemePicker from './HomeThemePicker'
import AboutUs from './AboutUs'
import SearchResults from './SearchResults'
import FavoritesPage from './FavoritesPage'
import Profile from './Profile'
import HomePage from './HomePage'
import OutfitsPage from './OutfitsPage'
import OutfitList from './OutfitList'

const closetCategories = [
  { value: 'Headwear', label: 'Headwear' },
  { value: 'Undertop', label: 'Base layer' },
  { value: 'Overtop', label: 'Outer layer' },
  { value: 'Bottom', label: 'Bottom' },
  { value: 'Shoe', label: 'Shoes' },
  { value: 'Misc', label: 'Accessories' }
]

const numericCategoryNames = [
  'Headwear',
  'Undertop',
  'Overtop',
  'Bottom',
  'Shoe',
  'Misc'
]

function getArticleCategory(article) {
  const category = article?.category

  return typeof category === 'number'
    ? numericCategoryNames[category]
    : category
}

function Dashboard({
  email,
  logout,
  readFavorites,
  hexToRgba,
  sliderColors,
  uploadedClosetStore,
  Closet,
  OutfitsList
}) {
  const [favorites, setFavorites] = useState(readFavorites)
  const [favoriteError, setFavoriteError] = useState('')
  const [accentColor, setAccentColor] = useState('#7046d6')

  const [page, setPage] = useState('outfits')

  const [menuOpen, setMenuOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [submittedStyle, setSubmittedStyle] = useState('')

  const [hasWeatherLocation, setHasWeatherLocation] = useState(
    () => Boolean(readDefaultLocation())
  )

  const [closetArticles, setClosetArticles] = useState([])

  // Load closet articles and refresh when navigating between pages
  useEffect(() => {
    let cancelled = false

    async function loadClosetArticles() {
      try {
        const result = await getArticles()

        const articles = Array.isArray(result)
          ? result
          : Array.isArray(result?.articles)
            ? result.articles
            : []

        if (!cancelled) {
          setClosetArticles(articles)
        }
      } catch (error) {
        console.error('Failed to load closet articles:', error)
      }
    }

    loadClosetArticles()

    return () => {
      cancelled = true
    }
  }, [page])

  // Recheck the saved location when navigating between pages
  useEffect(() => {
    setHasWeatherLocation(Boolean(readDefaultLocation()))
  }, [page])

  // Update the selected accent color throughout the website
  useEffect(() => {
    document.documentElement.style.setProperty(
      '--accent-color',
      accentColor
    )

    document.documentElement.style.setProperty(
      '--accent-soft',
      hexToRgba(accentColor, 0.19)
    )

    document.documentElement.style.setProperty(
      '--accent-strong',
      hexToRgba(accentColor, 0.58)
    )

    localStorage.setItem('wardrobe-accent-color', accentColor)
  }, [accentColor, hexToRgba])

  // Update and save favorites
  function updateFavorites(next) {
    try {
      localStorage.setItem(
        'wardrobe-favorites',
        JSON.stringify(next)
      )

      setFavorites(next)
      setFavoriteError('')

      return true
    } catch {
      setFavoriteError(
        'Favourites could not be saved in this browser.'
      )

      return false
    }
  }

  function toggleFavorite(item) {
    updateFavorites(
      favorites.some(saved => saved.id === item.id)
        ? favorites.filter(saved => saved.id !== item.id)
        : [...favorites, { ...item }]
    )
  }

  // Navigate to Profile to configure the weather location
  function openWeatherSettings() {
    setPage('profile')
    setMenuOpen(false)
  }

  const formattedDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }).format(new Date())

  const currentHour = new Date().getHours()

  const greeting =
    currentHour >= 5 && currentHour < 12
      ? 'Good morning'
      : currentHour >= 12 && currentHour < 17
        ? 'Good afternoon'
        : currentHour >= 17 && currentHour < 21
          ? 'Good evening'
          : 'Good night'

  return (
    <main className="app-shell editorial-shell">
      {/* Main navigation */}
      <header className="app-header editorial-header">
        <div className="editorial-left">
          <button
            className="editorial-menu"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            ☰
          </button>

          <div className="header-theme">
            <HomeThemePicker
              accentColor={accentColor}
              setAccentColor={setAccentColor}
              sliderColors={sliderColors}
            />
          </div>
        </div>

        <button
          className="app-brand editorial-logo"
          onClick={() => setPage('outfits')}
        >
          WARDROBE
        </button>

        <div className="editorial-right">
          <form
            className="header-search"
            role="search"
            onSubmit={event => {
              event.preventDefault()
              setPage('search')
            }}
          >
            <button aria-label="Search clothes" type="submit">
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <circle cx="10.8" cy="10.8" r="7.2" />
                <path d="m16 16 5 5" />
              </svg>
            </button>

            <input
              aria-label="Search clothes"
              placeholder="Search clothes"
              value={searchTerm}
              onChange={event => {
                setSearchTerm(event.target.value)
                setPage('search')
              }}
            />
          </form>

          <button
            className={page === 'favourites' ? 'active' : ''}
            onClick={() => setPage('favourites')}
            aria-label="Favourites"
            title="Favourites"
          >
            <CiHeart size={25} aria-hidden="true" />
          </button>

          <button
            className={page === 'profile' ? 'active' : ''}
            onClick={() => setPage('profile')}
            aria-label="Profile"
            title="Profile"
          >
            <CgProfile size={21} />
          </button>
        </div>
      </header>

      {/* Navigation menu */}
      {menuOpen && (
        <div className="editorial-menu-panel">
          <button
            onClick={() => {
              setPage('introduction')
              setMenuOpen(false)
            }}
          >
            About us
          </button>

          <button
            onClick={() => {
              setPage('closet')
              setMenuOpen(false)
            }}
          >
            Closet
          </button>

          <button
            onClick={() => {
              setPage('outfits-list')
              setMenuOpen(false)
            }}
          >
            Outfits
          </button>
        </div>
      )}

      {/* Favorite status message */}
      {favoriteError && (
        <p className="favorite-status" role="alert">
          {favoriteError}
        </p>
      )}

      {/* Selected page */}
      {page === 'profile' ? (
        <Profile
          email={email}
          logout={logout}
        />
      ) : page === 'favourites' ? (
        <FavoritesPage
          favorites={favorites}
          toggleFavorite={toggleFavorite}
        />
      ) : page === 'search' ? (
        <SearchResults
          searchTerm={searchTerm}
          favorites={favorites}
          toggleFavorite={toggleFavorite}
          uploadedClosetStore={uploadedClosetStore}
        />
      ) : page === 'outfits-list' ? (
        <OutfitList
          favorites={favorites}
          toggleFavorite={toggleFavorite}
          uploadedClosetStore={uploadedClosetStore}
        />
      ) : page === 'closet' ? (
        <Closet
          favorites={favorites}
          toggleFavorite={toggleFavorite}
        />
      ) : page === 'introduction' ? (
        <AboutUs />
      ) : page === 'home' ? (
        <HomePage
          accentColor={accentColor}
          setAccentColor={setAccentColor}
          sliderColors={sliderColors}
        />
      ) : page === 'weather' ? (
        <OutfitsPage
          favorites={favorites}
          toggleFavorite={toggleFavorite}
          searchTerm={searchTerm}
          submittedStyle={submittedStyle}
          uploadedClosetStore={uploadedClosetStore}
        />
      ) : (
        // Original home dashboard
        <section className="dashboard">
          <div className="dash-heading">
            <div>
              <p className="date">{formattedDate}</p>

              <h1>
                {greeting},{' '}
                {email?.split('@')[0] || 'there'} <span>✦</span>
              </h1>

              <p className="sub">
                Your wardrobe is ready when you are.
              </p>
            </div>

            <button
              className="add-btn"
              onClick={() => setPage('closet')}
            >
              <Icon name="plus" size={18} />
              Add to closet
            </button>
          </div>

          {/* Closet summary */}
          <div className="content-grid">
            <aside className="closet-summary">
              <div className="summary-top">
                <div>
                  <p>YOUR CLOSET</p>
                  <h3>{closetArticles.length} pieces</h3>
                </div>

                <button
                  onClick={() => setPage('closet')}
                  aria-label="View closet"
                >
                  <Icon name="arrow" size={17} />
                </button>
              </div>

              <div className="closet-category-counts">
                {closetCategories.map(category => {
                  const count = closetArticles.filter(
                    article =>
                      getArticleCategory(article) === category.value
                  ).length

                  return (
                    <div
                      className="closet-category-count"
                      key={category.value}
                    >
                      <span>{category.label}</span>
                      <strong>{count}</strong>
                    </div>
                  )
                })}
              </div>
            </aside>
          </div>

          {/* Weather-dependent dashboard content */}
          {hasWeatherLocation ? (
            <RecommendedOutfit
              favorites={favorites}
              toggleFavorite={toggleFavorite}
            />
          ) : (
            <div className="weather-setup-card">
              <div className="weather-setup-icon">
                <Icon name="spark" size={25} />
              </div>

              <div className="weather-setup-content">
                <span>PERSONALIZED OUTFIT RECOMMENDATIONS</span>

                <h2>
                  Get outfits made for your weather.
                </h2>

                <p>
                  Set your location to receive outfit recommendations
                  based on your local temperature and weather
                  conditions.
                </p>

                <button
                  className="weather-setup-button"
                  onClick={openWeatherSettings}
                >
                  Set Your Location
                  <Icon name="arrow" size={17} />
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  )
}

export default Dashboard
