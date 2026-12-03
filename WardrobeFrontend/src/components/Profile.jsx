
import { useState } from 'react'
import { CgProfile } from 'react-icons/cg'
import { MdOutlineEmail } from 'react-icons/md'
import Icon from './Icon'

import {
  DEFAULT_LOCATION_KEY,
  readDefaultLocation,
  searchLocations
} from '../weather'

// Show account settings and sign-out options
function Profile({ email, logout }) {
  const [username, setUsername] = useState(() =>
    localStorage.getItem('wardrobe-username') ||
    (email ? email.split('@')[0] : 'Guest')
  )
  const [editingUsername, setEditingUsername] = useState(false)
  const [usernameDraft, setUsernameDraft] = useState(username)
  const [usernameStatus, setUsernameStatus] = useState('')

  const [theme, setTheme] = useState(() =>
    localStorage.getItem('wardrobe-theme') || 'light'
  )

  const [openPassword, setOpenPassword] = useState(false)
  const [openTheme, setOpenTheme] = useState(false)
  const [openWeather, setOpenWeather] = useState(false)

  const [message, setMessage] = useState('')

  // Weather location settings
  const [defaultPlace, setDefaultPlace] = useState(readDefaultLocation)
  const [place, setPlace] = useState(readDefaultLocation)
  const [locationQuery, setLocationQuery] = useState(
    () => readDefaultLocation()?.label || ''
  )
  const [locationMatches, setLocationMatches] = useState([])
  const [locationError, setLocationError] = useState('')
  const [locationNotice, setLocationNotice] = useState('')
  const [searchingLocations, setSearchingLocations] = useState(false)

  function saveUsername(event) {
    event.preventDefault()
    const value = usernameDraft.trim()

    if (!value) {
      setUsernameStatus('Enter a username.')
      return
    }

    try {
      localStorage.setItem('wardrobe-username', value)
      setUsername(value)
      setEditingUsername(false)
      setUsernameStatus('')
    } catch {
      setUsernameStatus('Username could not be saved in this browser.')
    }
  }

  function changeTheme(value) {
    setTheme(value)
    document.documentElement.dataset.theme = value

    try {
      localStorage.setItem('wardrobe-theme', value)
    } catch {}
  }

  async function handleLocationSearch(event) {
    event.preventDefault()

    const query = locationQuery.trim()

    if (!query) {
      setLocationError('Enter a city or ZIP code.')
      setLocationMatches([])
      return
    }

    setSearchingLocations(true)
    setLocationError('')
    setLocationNotice('')
    setLocationMatches([])

    try {
      const results = await searchLocations(query)

      setLocationMatches(results || [])

      if (!results || results.length === 0) {
        setLocationError('No locations found. Try another search.')
      }
    } catch (error) {
      console.error('Location search failed:', error)
      setLocationError('Unable to search locations. Please try again.')
    } finally {
      setSearchingLocations(false)
    }
  }

  function selectLocation(match) {
    setPlace(match)
    setLocationQuery(match.label)
    setLocationMatches([])
    setLocationError('')
    setLocationNotice('')
  }

  function saveDefaultLocation() {
    if (!place) return

    try {
      localStorage.setItem(
        DEFAULT_LOCATION_KEY,
        JSON.stringify(place)
      )

      setDefaultPlace(place)
      setLocationNotice('Default weather location saved.')
      setLocationError('')
    } catch {
      setLocationError(
        'Location could not be saved in this browser.'
      )
    }
  }

  // Clear the saved default weather location
  function clearDefaultLocation() {
    try {
      localStorage.removeItem(DEFAULT_LOCATION_KEY)

      setDefaultPlace(null)
      setPlace(null)
      setLocationQuery('')
      setLocationMatches([])
      setLocationError('')
      setLocationNotice('Default weather location cleared.')
    } catch {
      setLocationError('Unable to clear the saved location.')
    }
  }

  const hasUnsavedLocation =
    place &&
    JSON.stringify(place) !== JSON.stringify(defaultPlace)

  return (
    <section className="settings-page">
      <section className="settings-account">
        <CgProfile size={54} aria-hidden="true" />
        <h2>{username}</h2>

        {editingUsername ? (
          <form className="username-form" onSubmit={saveUsername}>
            <label htmlFor="settings-username">Username</label>
            <input
              id="settings-username"
              value={usernameDraft}
              onChange={event => setUsernameDraft(event.target.value)}
              required
              maxLength={50}
              autoComplete="username"
            />

            <div className="favorite-actions">
              <button className="settings-purple" type="submit">
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingUsername(false)
                  setUsernameStatus('')
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <button
            className="username-edit"
            type="button"
            onClick={() => {
              setUsernameDraft(username)
              setEditingUsername(true)
              setUsernameStatus('')
            }}
          >
            Edit username
          </button>
        )}

        {usernameStatus && (
          <p role="status" className="settings-help">
            {usernameStatus}
          </p>
        )}

        <dl>
          <div>
            <dt>
              <MdOutlineEmail size={20} aria-hidden="true" />
              <span>Email</span>
            </dt>
            <dd>{email || 'Not signed in'}</dd>
          </div>
        </dl>
      </section>

      <section className="settings-section settings-combined">
        {/* Change password */}
        <div className="settings-option">
          <button
            className="settings-option-row"
            type="button"
            aria-expanded={openPassword}
            onClick={() => {
              setOpenPassword(!openPassword)
              setMessage('')
            }}
          >
            <span>Change password</span>
            <span className={openPassword ? 'option-arrow expanded' : 'option-arrow'}>
              <Icon name="chevron" size={20} />
            </span>
          </button>

          {openPassword && (
            <form
              className="settings-password-form"
              onSubmit={event => {
                event.preventDefault()
                setMessage(
                  'Password changes will be available when account authentication is connected.'
                )
              }}
            >
              <p className="settings-help">
                Password changes are not connected to an account service yet.
              </p>

              <label htmlFor="settings-current">Current password</label>
              <input
                id="settings-current"
                type="password"
                autoComplete="current-password"
                required
              />

              <label htmlFor="settings-new">New password</label>
              <input
                id="settings-new"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
              />

              <label htmlFor="settings-confirm">Confirm new password</label>
              <input
                id="settings-confirm"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
              />

              <button className="settings-purple" type="submit">
                Change password
              </button>

              {message && (
                <p role="status" className="settings-help">
                  {message}
                </p>
              )}
            </form>
          )}
        </div>

        {/* Themes */}
        <div className="settings-option">
          <button
            className="settings-option-row"
            type="button"
            aria-expanded={openTheme}
            onClick={() => setOpenTheme(!openTheme)}
          >
            <span>Themes</span>
            <span className={openTheme ? 'option-arrow expanded' : 'option-arrow'}>
              <Icon name="chevron" size={20} />
            </span>
          </button>

          {openTheme && (
            <div className="settings-theme-controls">
              <label className="theme-label" htmlFor="theme-select">
                Switch to a different theme
              </label>
              <select
                id="theme-select"
                value={theme}
                onChange={event => changeTheme(event.target.value)}
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </div>
          )}
        </div>

        {/* Weather and location */}
        <div className="settings-option">
          <button
            className="settings-option-row"
            type="button"
            aria-expanded={openWeather}
            onClick={() => {
              setOpenWeather(!openWeather)
              setLocationError('')
              setLocationNotice('')
            }}
          >
            <span>Weather & Location</span>
            <span className={openWeather ? 'option-arrow expanded' : 'option-arrow'}>
              <Icon name="chevron" size={20} />
            </span>
          </button>

          {openWeather && (
            <div className="settings-weather-controls">
              <p className="settings-help">
                Set your default location so your dashboard can use
                local weather for its daily outfit recommendations.
              </p>

              {/* Current default location */}
              <div className="settings-current-location">
                <div className="settings-location-heading">
                  <div>
                    <strong>Current default location</strong>
                    <p>
                      {defaultPlace?.label || 'No default location selected'}
                    </p>
                  </div>

                  {defaultPlace && (
                    <button
                      type="button"
                      className="settings-clear-location"
                      onClick={clearDefaultLocation}
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Location search */}
              <form onSubmit={handleLocationSearch}>
                <label htmlFor="weather-location">
                  Search for a city or ZIP code
                </label>

                <input
                  id="weather-location"
                  type="text"
                  value={locationQuery}
                  onChange={event => {
                    setLocationQuery(event.target.value)
                    setLocationError('')
                    setLocationNotice('')
                  }}
                  placeholder="e.g. Ann Arbor, MI"
                />

                <button
                  className="settings-purple"
                  type="submit"
                  disabled={searchingLocations}
                >
                  {searchingLocations ? 'Searching...' : 'Search locations'}
                </button>
              </form>

              {/* Location search results */}
              {locationMatches.length > 0 && (
                <div className="settings-location-results">
                  <strong>Choose a location</strong>

                  {locationMatches.map((match, index) => (
                    <button
                      type="button"
                      key={`${match.label}-${index}`}
                      onClick={() => selectLocation(match)}
                    >
                      {match.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Selected location */}
              {place && (
                <div className="settings-selected-location">
                  <strong>Selected location</strong>
                  <p>{place.label}</p>

                  {hasUnsavedLocation && (
                    <button
                      className="settings-purple"
                      type="button"
                      onClick={saveDefaultLocation}
                    >
                      Save as default
                    </button>
                  )}

                  {!hasUnsavedLocation && (
                    <p className="settings-help">
                      This is your saved default location.
                    </p>
                  )}
                </div>
              )}

              {locationError && (
                <p role="alert" className="settings-help">
                  {locationError}
                </p>
              )}

              {locationNotice && (
                <p role="status" className="settings-help">
                  {locationNotice}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      <div className="settings-signout">
        <button type="button" onClick={logout}>
          Sign out
        </button>
      </div>
    </section>
  )
}

export default Profile
