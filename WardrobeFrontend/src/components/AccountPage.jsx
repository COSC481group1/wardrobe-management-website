import React, { useState } from 'react'
import { loginUser, registerUser } from '../api/auth'

// Handle the sign up and log in forms
function AccountPage({ mode, onComplete, changeMode, onClose }) {
  const signup = mode === 'signup'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()

    if (signup && password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setError('')

    try {
      if (signup) {
        await registerUser({ email: email.trim(), password })
        await loginUser({ email: email.trim(), password })
      } else {
        await loginUser({ email: email.trim(), password })
      }

      onComplete(email.trim())
    } catch (err) {
      setError(err.message || 'Authentication failed.')
    }
  }

  return (
    <main className="account-page">
      <button
        className="account-close"
        type="button"
        aria-label="Close account page and go to main page"
        onClick={onClose}
      >
        ×
      </button>

      <section className="account-art" aria-label="Wardrobe">
        <div className="wardrobe-card">
          <h2>Wardrobe</h2>
          <p>Everything you own,<br />in one place.</p>
        </div>
      </section>

      <section className="account-panel">
        <div className="account-form-wrap">
          <h1>{signup ? 'Create your account' : 'Log in'}</h1>

          <p className="account-subtitle">
            {signup
              ? 'Start building your digital closet'
              : 'Welcome back to your digital closet'}
          </p>

          <form onSubmit={submit}>
            <div className="account-field">
              <label htmlFor="account-email">Email</label>
              <input
                id="account-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>

            <div className="account-field">
              <label htmlFor="account-password">Password</label>

              <div className="password-input">
                <input
                  id="account-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  minLength={8}
                  required
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value)
                    setError('')
                  }}
                  aria-describedby={signup ? 'password-hint' : undefined}
                />

                <button
                  type="button"
                  aria-controls="account-password"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              {signup && (
                <p id="password-hint" className="password-hint">
                  At least 8 characters
                </p>
              )}
            </div>

            {signup && (
              <div className="account-field">
                <label htmlFor="account-confirm">Confirm password</label>

                <div className="password-input">
                  <input
                    id="account-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    value={confirm}
                    onChange={e => {
                      setConfirm(e.target.value)
                      setError('')
                    }}
                    aria-invalid={!!error}
                    aria-describedby={error ? 'account-error' : undefined}
                  />

                  <button
                    type="button"
                    aria-controls="account-confirm"
                    aria-pressed={showConfirm}
                    onClick={() => setShowConfirm(!showConfirm)}
                  >
                    {showConfirm ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <p id="account-error" className="account-error" role="alert">
                {error}
              </p>
            )}

            <button className="account-submit" type="submit">
              {signup ? 'Create account' : 'Log in'}
            </button>
          </form>

          <p className="account-switch">
            {signup
              ? 'Already have an account?'
              : 'Don’t have an account?'}{' '}
            <button
              type="button"
              onClick={() => changeMode(signup ? 'signin' : 'signup')}
            >
              {signup ? 'Log in' : 'Create an account'}
            </button>
          </p>
        </div>
      </section>
    </main>
  )
}

export default AccountPage