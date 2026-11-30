import React, { useState, useEffect, useRef } from 'react'
import './App.css'
import { DEFAULT_LOCATION_KEY, readDefaultLocation, searchLocations, getWeather, sendWeather, describeWeather } from './weather'
import { CgProfile } from 'react-icons/cg'
import { CiHeart } from 'react-icons/ci'
import { BsChatText } from 'react-icons/bs'
import { MdHome, MdOutlineEmail } from 'react-icons/md'
import { TfiLayoutColumn2 } from 'react-icons/tfi'
import { BiCloset } from 'react-icons/bi'
import { loginUser, registerUser, callApi, logout } from './api/auth'

import Outfit from './components/Outfit'
import HomeThemePicker from './components/HomeThemePicker'
import AboutUs from './components/AboutUs'
import SearchResults from './components/SearchResults'
import FavoritesPage from './components/FavoritesPage'
import Profile from './components/Profile'
import HomePage from './components/HomePage'
import AccountPage from './components/AccountPage'
import Landing from './components/Landing'
import Login from './components/Login'
import { hueToHex } from './utils/hueToHex'
import { hexToHue } from './utils/hexToHue'
import { ACCENT_OPTIONS } from './utils/accentOptions'
import DashboardWrapper from './components/DashboardWrapper'

// Load all clothing images from src/assets
const clothingImages = import.meta.glob(
  './assets/*.{jpg,jpeg,png,webp,heic}',
  {
    eager: true,
    query: '?url',
    import: 'default'
  }
)

function getClothingImage(filename) {
  return clothingImages[`./assets/${filename}`]
}

// control the current page and keep track of the logged in user
function App() {
  useEffect(() => {
    document.documentElement.dataset.theme =
      localStorage.getItem('wardrobe-theme') || 'light'
  }, [])

  const [view, setView] = useState(() =>
    localStorage.getItem('myapp-email') ? 'app' : 'landing'
  )

  const [email, setEmail] = useState(
    () => localStorage.getItem('myapp-email') || ''
  )

  const [slideFromStart, setSlideFromStart] = useState(false)

  const openIntroduction = () => {
    setSlideFromStart(true)
    setView('login')
  }

  const login = (e) => {
    localStorage.setItem('myapp-email', e)
    setEmail(e)
    setView('app')
  }

  const logout = () => {
    localStorage.removeItem('myapp-email')
    setEmail('')
    setView('signin')
  }

  return view === 'landing' ? (
    <Landing goLogin={openIntroduction} />
  ) : view === 'login' ? (
    <div className={slideFromStart ? 'start-slide-up' : ''}>
      <Login
        goHome={() => {
          setSlideFromStart(false)
          setView('landing')
        }}
        onLogin={login}
        goSignup={() => {
          setSlideFromStart(false)
          setView('signup')
        }}
        goSignin={() => {
          setSlideFromStart(false)
          setView('signin')
        }}
      />
    </div>
  ) : view === 'signup' || view === 'signin' ? (
    <AccountPage
      key={view}
      mode={view}
      onComplete={login}
      changeMode={setView}
      onClose={() => setView('landing')}
    />
  ) : (
    <DashboardWrapper
      email={email}
      logout={logout}
    />
  )
}
export default App