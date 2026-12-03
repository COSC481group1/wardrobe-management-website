
import { useState, useEffect } from 'react'
import './App.css'
import { logout as logoutUser } from './api/auth'

import Landing from './components/Landing'
import Login from './components/Login'
import AccountPage from './components/AccountPage'
import DashboardWrapper from './components/DashboardWrapper'

// Control the current page and keep track of the logged-in user
export default function App() {
  // Restore the saved theme when the application starts
  useEffect(() => {
    document.documentElement.dataset.theme =
      localStorage.getItem('wardrobe-theme') || 'light'
  }, [])

// ...
  // Show the start page first
  const [view, setView] = useState('landing')

  // Restore the saved email
  const [email, setEmail] = useState(
    () => localStorage.getItem('myapp-email') || ''
  )

  // Track whether the introduction should slide up
  const [slideFromStart, setSlideFromStart] = useState(false)

  // Open the login introduction with the slide animation
  const openIntroduction = () => {
    setSlideFromStart(true)
    setView('login')
  }

  // Save the email and open the dashboard
  const login = (userEmail) => {
    localStorage.setItem('myapp-email', userEmail)
    setEmail(userEmail)
    setView('app')
  }

  // Clear the login session and return to sign-in
  const handleLogout = () => {
    logoutUser()
    localStorage.removeItem('myapp-email')
    setEmail('')
    setView('signin')
  }

  // Landing page
  if (view === 'landing') {
    return <Landing goLogin={openIntroduction} />
  }

  // Login introduction page
  if (view === 'login') {
    return (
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
    )
  }

  // Sign-in and sign-up pages
  if (view === 'signup' || view === 'signin') {
    return (
      <AccountPage
        key={view}
        mode={view}
        onComplete={login}
        changeMode={setView}
        onClose={() => setView('landing')}
      />
    )
  }

  // Main application dashboard
  return (
    <DashboardWrapper
      email={email}
      logout={handleLogout}
    />
  )
}
