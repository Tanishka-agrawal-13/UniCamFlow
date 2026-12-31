import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './App.css'

const API_URL = 'http://localhost:5000'

const themes = [
  {
    id: 'light',
    name: 'Light',
    icon: '☀️'
  },
  {
    id: 'dark',
    name: 'Dark',
    icon: '🌙'
  },
  {
    id: 'lavender',
    name: 'Lavender',
    icon: '💜'
  },
  {
    id: 'ocean',
    name: 'Ocean',
    icon: '🌊'
  },
  {
    id: 'sage',
    name: 'Sage',
    icon: '🌿'
  },
  {
    id: 'rose',
    name: 'Rose',
    icon: '🌹'
  },
  {
    id: 'midnight',
    name: 'Midnight',
    icon: '🌌'
  }
]

function ProfileSettings() {
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  const [profile, setProfile] = useState(null)
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const [theme, setTheme] = useState(
    localStorage.getItem('unicamflow-theme') || 'light'
  )

  const getToken = () => {
    return (
      localStorage.getItem('token') ||
      sessionStorage.getItem('token')
    )
  }

  useEffect(() => {
    document.documentElement.setAttribute(
      'data-theme',
      theme
    )

    localStorage.setItem(
      'unicamflow-theme',
      theme
    )
  }, [theme])

  useEffect(() => {
    fetchProfile()
  }, [])

  const fetchProfile = async () => {
    try {
      const token = getToken()

      if (!token) {
        navigate('/login')
        return
      }

      const response = await fetch(
        `${API_URL}/api/profile`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Failed to load profile'
        )
      }

      setProfile(data.profile)
      setName(data.profile.name || '')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveName = async (e) => {
    e.preventDefault()

    if (!name.trim()) {
      setError('Name cannot be empty')
      return
    }

    try {
      setSaving(true)
      setError('')
      setMessage('')

      const token = getToken()

      const response = await fetch(
        `${API_URL}/api/profile`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            name: name.trim()
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message || 'Failed to update profile'
        )
      }

      setProfile((current) => ({
        ...current,
        name: name.trim()
      }))

      setMessage('Profile updated successfully')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0]

    if (!file) {
      return
    }

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ]

    if (!allowedTypes.includes(file.type)) {
      setError(
        'Please select a JPG, PNG or WebP image.'
      )
      e.target.value = ''
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5 MB.')
      e.target.value = ''
      return
    }

    try {
      setUploading(true)
      setError('')
      setMessage('')

      const token = getToken()

      const formData = new FormData()

      formData.append(
        'profile_image',
        file
      )

      const response = await fetch(
        `${API_URL}/api/profile/image`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`
          },
          body: formData
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message ||
          'Failed to upload profile picture'
        )
      }

      setProfile((current) => ({
        ...current,
        profile_image: data.profile_image
      }))

      setMessage(
        'Profile picture updated successfully'
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const handleRemoveImage = async () => {
    try {
      setUploading(true)
      setError('')
      setMessage('')

      const token = getToken()

      const response = await fetch(
        `${API_URL}/api/profile/image`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message ||
          'Failed to remove profile picture'
        )
      }

      setProfile((current) => ({
        ...current,
        profile_image: null
      }))

      setMessage(
        'Profile picture removed successfully'
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setUploading(false)
    }
  }

  const getProfileImageUrl = () => {
    if (!profile?.profile_image) {
      return null
    }

    return `${API_URL}/uploads/profile/${profile.profile_image}`
  }

  const getInitials = () => {
    if (!profile?.name) {
      return '?'
    }

    return profile.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase()
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')

    navigate('/login')
  }

  if (loading) {
    return (
      <div className="profile-page">
        <div className="profile-loading">
          Loading profile...
        </div>
      </div>
    )
  }

  return (
    <div className="profile-page">

      <header className="profile-topbar">
        <div>
          <button
            className="profile-back-btn"
            onClick={() => navigate('/dashboard')}
          >
            ← Dashboard
          </button>
        </div>

        <div className="profile-topbar-brand">
          UniCam<span>Flow</span>
        </div>

        <button
          className="profile-logout-btn"
          onClick={handleLogout}
        >
          Logout
        </button>
      </header>


      <main className="profile-container">

        <div className="profile-heading">
          <p className="section-eyebrow">
            ACCOUNT
          </p>

          <h1>Profile & Settings</h1>

          <p>
            Manage your profile, appearance and
            account preferences.
          </p>
        </div>


        {message && (
          <div className="profile-message success">
            {message}
          </div>
        )}

        {error && (
          <div className="profile-message error">
            {error}
          </div>
        )}


        {/* PROFILE */}

        <section className="profile-section">

          <div className="profile-section-heading">
            <div>
              <h2>Profile</h2>
              <p>
                Your personal information and profile picture.
              </p>
            </div>
          </div>


          <div className="profile-card">

            <div className="profile-picture-area">

              <div className="profile-avatar-large">
                {getProfileImageUrl() ? (
                  <img
                    src={getProfileImageUrl()}
                    alt="Profile"
                  />
                ) : (
                  <span>
                    {getInitials()}
                  </span>
                )}
              </div>

              <div className="profile-picture-actions">

                <h3>Profile picture</h3>

                <p>
                  JPG, PNG or WebP · Maximum 5 MB
                </p>

                <div className="profile-picture-buttons">

                  <button
                    className="primary-btn"
                    onClick={() =>
                      fileInputRef.current?.click()
                    }
                    disabled={uploading}
                  >
                    {uploading
                      ? 'Uploading...'
                      : 'Change Photo'}
                  </button>

                  {profile?.profile_image && (
                    <button
                      className="secondary-btn"
                      onClick={handleRemoveImage}
                      disabled={uploading}
                    >
                      Remove
                    </button>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    hidden
                  />

                </div>

              </div>

            </div>


            <div className="profile-divider" />


            <form
              className="profile-form"
              onSubmit={handleSaveName}
            >

              <div className="profile-form-group">
                <label>Name</label>

                <input
                  type="text"
                  value={name}
                  onChange={(e) =>
                    setName(e.target.value)
                  }
                  placeholder="Enter your name"
                />
              </div>

              <div className="profile-form-group">
                <label>Email</label>

                <input
                  type="email"
                  value={profile?.email || ''}
                  disabled
                />
              </div>

{profile?.role === 'student' && (
  <div className="profile-form-group">
    <label>Student ID</label>
    <input
      type="text"
      value={profile?.student_id || 'Not assigned'}
      disabled
    />
  </div>
)}

{profile?.role === 'staff' && (
  <div className="profile-form-group">
    <label>Staff ID</label>
    <input
      type="text"
      value="Not assigned"
      disabled
    />
  </div>
)}

<div className="profile-form-group">
  <label>Academic Department</label>

  <input
    type="text"
    value={
      profile?.academic_department_name ||
      profile?.service_department_name ||
      'Not assigned'
    }
    disabled
  />
</div>

<div className="profile-form-group">
  <label>Academic Program</label>

  <input
    type="text"
    value={profile?.program_name || 'Not assigned'}
    disabled
  />
</div>

              <div className="profile-form-group">
                <label>Account role</label>

                <input
                  type="text"
                  value={
                    profile?.role
                      ? profile.role
                          .charAt(0)
                          .toUpperCase() +
                        profile.role.slice(1)
                      : ''
                  }
                  disabled
                />
              </div>

              <div className="profile-save-row">
                <button
                  type="submit"
                  className="primary-btn"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : 'Save Changes'}
                </button>
              </div>

            </form>

          </div>

        </section>


        {/* APPEARANCE */}

        <section className="profile-section">

          <div className="profile-section-heading">
            <div>
              <h2>Appearance</h2>

              <p>
                Choose how UniCamFlow looks across the application.
              </p>
            </div>
          </div>


          <div className="theme-grid">

            {themes.map((item) => (
              <button
                key={item.id}
                className={`theme-option ${
                  theme === item.id
                    ? 'selected'
                    : ''
                }`}
                onClick={() =>
                  setTheme(item.id)
                }
              >

                <span className="theme-option-icon">
                  {item.icon}
                </span>

                <span className="theme-option-name">
                  {item.name}
                </span>

                {theme === item.id && (
                  <span className="theme-check">
                    ✓
                  </span>
                )}

              </button>
            ))}

          </div>

        </section>


        {/* NOTIFICATIONS */}

        <section className="profile-section">

          <div className="profile-section-heading">
            <div>
              <h2>Notifications</h2>

              <p>
                Notification controls will be available here.
              </p>
            </div>
          </div>

          <div className="settings-placeholder">
            <span>🔔</span>

            <div>
              <strong>
                Notification preferences
              </strong>

              <p>
                Service requests, bookings, maintenance
                and campus updates.
              </p>
            </div>

            <span className="coming-soon">
              Coming soon
            </span>
          </div>

        </section>


        {/* SECURITY */}

        <section className="profile-section">

          <div className="profile-section-heading">
            <div>
              <h2>Security</h2>

              <p>
                Manage your account security.
              </p>
            </div>
          </div>

          <div className="settings-placeholder">
            <span>🔐</span>

            <div>
              <strong>
                Password & sessions
              </strong>

              <p>
                Change password and manage active sessions.
              </p>
            </div>

            <span className="coming-soon">
              Coming soon
            </span>
          </div>

        </section>

      </main>

    </div>
  )
}

export default ProfileSettings