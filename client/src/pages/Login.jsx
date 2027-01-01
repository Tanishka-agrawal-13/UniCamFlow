import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../App.css'

function Login() {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e) => {
    e.preventDefault()

    setError('')
    setLoading(true)

    try {
      const response = await fetch('https://unicamflow.onrender.com/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Login failed')
      }

      // Clear previous login data from both storages
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      sessionStorage.removeItem('token')
      sessionStorage.removeItem('user')

      // Save current login
      const storage = rememberMe ? localStorage : sessionStorage

      storage.setItem('token', data.token)
      storage.setItem('user', JSON.stringify(data.user))

      navigate('/dashboard')
    } catch (error) {
      setError(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      {/* Left Section: Branding & Campus Preview */}
      <section aria-label="UniCamFlow Overview" className="login-brand-panel">
        <div
          className="login-decor-circle login-decor-circle--top"
          aria-hidden="true"
        />
        <div
          className="login-decor-circle login-decor-circle--bottom"
          aria-hidden="true"
        />

        {/* Top Brand Logo */}
        <div className="login-brand-top">
          <Link to="/" className="login-brand-logo">
            <span className="login-brand-mark" aria-hidden="true">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M12 3L3 7.5L12 12L21 7.5L12 3Z"
                  fill="#6D5DFC"
                />
                <path
                  d="M6 10.5V16.5C6 18.433 8.68629 20 12 20C15.3137 20 18 18.433 18 16.5V10.5L12 13.5L6 10.5Z"
                  fill="#8B7CFF"
                />
              </svg>
            </span>
            <span className="login-brand-name">UniCamFlow</span>
          </Link>
        </div>

        {/* Center Headline & Campus Dashboard Preview */}
        <div className="login-brand-content">
          <div className="login-brand-hero">
            <h1>Welcome!</h1>
            <p>Your campus experience, all connected in one place.</p>
          </div>

          <div className="login-snapshot-card">
            <div className="login-snapshot-header">
              <div className="login-snapshot-title-wrap">
                <span className="login-snapshot-header-icon">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    dashboard
                  </span>
                </span>
                <span className="login-snapshot-title">
                  Campus Portal Snapshot
                </span>
              </div>
              <span className="login-snapshot-pill">
                <span className="login-live-dot" aria-hidden="true" />
                <span>Live</span>
              </span>
            </div>

            <div className="login-snapshot-list">
              <div className="login-snapshot-item">
                <div className="login-snapshot-item-left">
                  <span className="login-snapshot-item-icon">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      meeting_room
                    </span>
                  </span>
                  <div>
                    <p className="login-snapshot-item-title">Resource Booking</p>
                    <p className="login-snapshot-item-desc">
                      Science Lab B-204 · Available
                    </p>
                  </div>
                </div>
                <span className="login-snapshot-action">Reserve</span>
              </div>

              <div className="login-snapshot-item">
                <div className="login-snapshot-item-left">
                  <span className="login-snapshot-item-icon">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      support_agent
                    </span>
                  </span>
                  <div>
                    <p className="login-snapshot-item-title">Student Services</p>
                    <p className="login-snapshot-item-desc">
                      ID &amp; Transcript Requests
                    </p>
                  </div>
                </div>
                <span className="login-snapshot-pill">Active</span>
              </div>

              <div className="login-snapshot-item">
                <div className="login-snapshot-item-left">
                  <span className="login-snapshot-item-icon">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      build
                    </span>
                  </span>
                  <div>
                    <p className="login-snapshot-item-title">Campus Facilities</p>
                    <p className="login-snapshot-item-desc">
                      Maintenance updates &amp; tracking
                    </p>
                  </div>
                </div>
                <span className="login-snapshot-pill">Tracked</span>
              </div>
            </div>
          </div>
        </div>

        {/* Subtle Footer Note on Left Panel */}
        <div className="login-brand-footer">
          <p>Centralized University Campus Management Platform</p>
        </div>
      </section>

      {/* Right Section: Login Form */}
      <main className="login-form-panel">
        <div className="login-card">
          <header className="login-card-header">
            <h2>Sign in to UniCamFlow</h2>
            <p className="login-subtitle">
              Enter your credentials to access your account.
            </p>
          </header>

          <form className="login-form" onSubmit={handleLogin}>
            <div className="login-field">
              <label htmlFor="email">Email Address</label>
              <div className="login-input-wrap">
                <span
                  className="material-symbols-outlined login-input-icon"
                  aria-hidden="true"
                >
                  mail
                </span>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your university email"
                  className="login-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="password">Password</label>
              <div className="login-input-wrap">
                <span
                  className="material-symbols-outlined login-input-icon"
                  aria-hidden="true"
                >
                  lock
                </span>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="login-input login-input--password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  id="toggle-password"
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="login-password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    {showPassword ? 'visibility_off' : 'visibility'}
                  </span>
                </button>
              </div>
            </div>

            <div className="login-options">
              <label className="remember-me" htmlFor="remember-me">
                <input
                  id="remember-me"
                  name="remember-me"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember Me</span>
              </label>

              <Link to="/forgot-password" className="login-forgot-link">
                Forgot Password?
              </Link>
            </div>

            {error && (
              <p className="login-error" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              <span>{loading ? 'Signing in...' : 'Sign In'}</span>
            </button>
          </form>
        </div>
      </main>
    </div>
  )
}

export default Login
