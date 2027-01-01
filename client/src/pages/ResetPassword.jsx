
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import '../App.css'

function ResetPassword() {
  const { token } = useParams()

  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()

    setMessage('')
    setError('')

    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch(
        `https://unicamflow.onrender.com/api/auth/reset-password/${token}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ password })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Password reset failed')
      }

      setMessage(data.message)
      setPassword('')
      setConfirmPassword('')

    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">

        <div className="login-logo">
          UniCam<span>Flow</span>
        </div>

        <h1>Reset Password</h1>

        <p className="login-subtitle">
          Create a new password for your account.
        </p>

        <form className="login-form" onSubmit={handleSubmit}>

          <div className="form-group">
            <label htmlFor="password">New Password</label>
            <input
              id="password"
              type="password"
              placeholder="Enter new password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="confirmPassword">Confirm Password</label>
            <input
              id="confirmPassword"
              type="password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              minLength={8}
              required
            />
          </div>

          {message && (
            <p className="login-success">{message}</p>
          )}

          {error && (
            <p className="login-error">{error}</p>
          )}

          {!message && (
            <button
              type="submit"
              className="login-submit"
              disabled={loading}
            >
              {loading ? 'Updating...' : 'Reset Password'}
            </button>
          )}

        </form>

        <p className="login-back">
          <Link to="/login">← Back to Login</Link>
        </p>

      </div>
    </div>
  )
}

export default ResetPassword
