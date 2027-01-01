
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './App.css'

const API_BASE_URL = 'https://unicamflow.onrender.com'

const THEMES = [
  {
    id: 'light',
    name: 'Light',
    icon: 'light_mode',
    bg: '#f8f7f4',
    surface: '#ffffff',
    accent: '#6d5dfc',
    ink: '#111827'
  },
  {
    id: 'dark',
    name: 'Dark',
    icon: 'dark_mode',
    bg: '#0f1117',
    surface: '#1b1f29',
    accent: '#8b7cff',
    ink: '#f3f4f6'
  },
  {
    id: 'lavender',
    name: 'Lavender',
    icon: 'palette',
    bg: '#f3e8ff',
    surface: '#f8f1ff',
    accent: '#9b5de5',
    ink: '#342044'
  },
  {
    id: 'ocean',
    name: 'Ocean',
    icon: 'water',
    bg: '#dff3f8',
    surface: '#eaf8fb',
    accent: '#0789a8',
    ink: '#103b46'
  },
  {
    id: 'sage',
    name: 'Sage',
    icon: 'eco',
    bg: '#e7f2e8',
    surface: '#f0f8f1',
    accent: '#5f9369',
    ink: '#24382a'
  },
  {
    id: 'rose',
    name: 'Rose',
    icon: 'local_florist',
    bg: '#fce8ed',
    surface: '#fff0f3',
    accent: '#e45b78',
    ink: '#43252e'
  },
  {
    id: 'midnight',
    name: 'Midnight',
    icon: 'nights_stay',
    bg: '#07111f',
    surface: '#10213a',
    accent: '#38bdf8',
    ink: '#eef6ff',
    wide: true
  }
]

function readStoredAuth() {
  const token =
    localStorage.getItem('token') || sessionStorage.getItem('token')
  const storedUser =
    localStorage.getItem('user') || sessionStorage.getItem('user')

  if (!token || !storedUser) {
    return { token: null, user: null }
  }

  try {
    return { token, user: JSON.parse(storedUser) }
  } catch {
    return { token: null, user: null }
  }
}

function persistStoredUserName(newName) {
  ;['localStorage', 'sessionStorage'].forEach((storageName) => {
    const storage = window[storageName]
    const raw = storage.getItem('user')
    if (!raw) return

    try {
      const parsed = JSON.parse(raw)
      parsed.name = newName
      storage.setItem('user', JSON.stringify(parsed))
    } catch {
      // Ignore malformed stored JSON
    }
  })
}

function getInitials(name) {
  if (!name || typeof name !== 'string') return 'S'

  const parts = name.trim().split(/\s+/).filter(Boolean)

  if (parts.length === 0) return 'S'
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase()

  return (
    parts[0].charAt(0) +
    parts[parts.length - 1].charAt(0)
  ).toUpperCase()
}

function formatLabel(value) {
  if (!value) return '—'

  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function formatDate(value) {
  if (!value) return '—'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

function ProfileSettings() {
  const navigate = useNavigate()
  const nameInputRef = useRef(null)
  const profileMenuRef = useRef(null)

  const [{ token, user }] = useState(readStoredAuth)

  const [profile, setProfile] = useState(null)
  const [institutionName, setInstitutionName] = useState(
    () => user?.institution_name || ''
  )
  const [unreadCount, setUnreadCount] = useState(0)
  const [avatarFailed, setAvatarFailed] = useState(false)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [isEditing, setIsEditing] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [saving, setSaving] = useState(false)

  const [successMessage, setSuccessMessage] = useState('')
  const [actionError, setActionError] = useState('')

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)

  const [theme, setTheme] = useState(
    () => localStorage.getItem('unicamflow-theme') || 'light'
  )

  const clearAuthAndRedirect = useCallback(() => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')
    navigate('/login')
  }, [navigate])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('unicamflow-theme', theme)
  }, [theme])

  const loadProfileData = useCallback(async () => {
    if (!token) return

    setLoading(true)
    setLoadError('')

    const headers = { Authorization: `Bearer ${token}` }

    const [profileResult, meResult, unreadResult] = await Promise.allSettled([
      fetch(`${API_BASE_URL}/api/profile`, { headers }),
      fetch(`${API_BASE_URL}/api/auth/me`, { headers }),
      fetch(`${API_BASE_URL}/api/notifications/unread-count`, { headers })
    ])

    const authFailed = [profileResult, meResult, unreadResult].some(
      (result) =>
        result.status === 'fulfilled' && result.value.status === 401
    )

    if (authFailed) {
      clearAuthAndRedirect()
      return
    }

    if (profileResult.status === 'fulfilled') {
      try {
        const data = await profileResult.value.json()

        if (profileResult.value.ok && data.profile) {
          setProfile(data.profile)
          setDraftName(data.profile.name || '')
          setAvatarFailed(false)
        } else {
          setLoadError(data.message || 'Failed to load profile.')
        }
      } catch {
        setLoadError('Failed to load profile.')
      }
    } else {
      setLoadError(
        'Unable to connect to the server. Please check your connection and try again.'
      )
    }

    if (meResult.status === 'fulfilled' && meResult.value.ok) {
      try {
        const data = await meResult.value.json()

        if (data.user?.institution_name) {
          setInstitutionName(data.user.institution_name)
        }
      } catch {
        // Keep stored institution_name fallback
      }
    }

    if (unreadResult.status === 'fulfilled' && unreadResult.value.ok) {
      try {
        const data = await unreadResult.value.json()
        setUnreadCount(Number(data.unread_count) || 0)
      } catch {
        // Ignore badge fetch errors
      }
    }

    setLoading(false)
  }, [token, clearAuthAndRedirect])

  useEffect(() => {
    if (!token || !user) {
      navigate('/login')
      return
    }

    let cancelled = false
    const headers = { Authorization: `Bearer ${token}` }

    const fetchInitial = async () => {
      const [profileResult, meResult, unreadResult] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/profile`, { headers }),
        fetch(`${API_BASE_URL}/api/auth/me`, { headers }),
        fetch(`${API_BASE_URL}/api/notifications/unread-count`, { headers })
      ])

      if (cancelled) return

      const authFailed = [profileResult, meResult, unreadResult].some(
        (result) =>
          result.status === 'fulfilled' && result.value.status === 401
      )

      if (authFailed) {
        clearAuthAndRedirect()
        return
      }

      if (profileResult.status === 'fulfilled') {
        try {
          const data = await profileResult.value.json()

          if (!cancelled) {
            if (profileResult.value.ok && data.profile) {
              setProfile(data.profile)
              setDraftName(data.profile.name || '')
              setAvatarFailed(false)
            } else {
              setLoadError(data.message || 'Failed to load profile.')
            }
          }
        } catch {
          if (!cancelled) {
            setLoadError('Failed to load profile.')
          }
        }
      } else if (!cancelled) {
        setLoadError(
          'Unable to connect to the server. Please check your connection and try again.'
        )
      }

      if (meResult.status === 'fulfilled' && meResult.value.ok) {
        try {
          const data = await meResult.value.json()

          if (!cancelled && data.user?.institution_name) {
            setInstitutionName(data.user.institution_name)
          }
        } catch {
          // Keep stored institution_name fallback
        }
      }

      if (unreadResult.status === 'fulfilled' && unreadResult.value.ok) {
        try {
          const data = await unreadResult.value.json()

          if (!cancelled) {
            setUnreadCount(Number(data.unread_count) || 0)
          }
        } catch {
          // Ignore badge fetch errors
        }
      }

      if (!cancelled) {
        setLoading(false)
      }
    }

    fetchInitial()

    return () => {
      cancelled = true
    }
  }, [token, user, navigate, clearAuthAndRedirect])

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target)
      ) {
        setProfileMenuOpen(false)
      }
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false)
        setSidebarOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const handleStartEdit = () => {
    setActionError('')
    setSuccessMessage('')
    setDraftName(profile?.name || '')
    setIsEditing(true)

    setTimeout(() => {
      nameInputRef.current?.focus()
    }, 0)
  }

  const handleCancelEdit = () => {
    setActionError('')
    setDraftName(profile?.name || '')
    setIsEditing(false)
  }

  const handleSaveProfile = async (event) => {
    event.preventDefault()

    const trimmedName = draftName.trim()

    if (!trimmedName) {
      setActionError('Full name is required.')
      return
    }

    try {
      setSaving(true)
      setActionError('')
      setSuccessMessage('')

      const response = await fetch(`${API_BASE_URL}/api/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ name: trimmedName })
      })

      if (response.status === 401) {
        clearAuthAndRedirect()
        return
      }

      const data = await response.json()

      if (!response.ok) {
        setActionError(data.message || 'Failed to update profile.')
        return
      }

      setProfile((current) =>
        current ? { ...current, name: trimmedName } : current
      )

      persistStoredUserName(trimmedName)
      setIsEditing(false)
      setSuccessMessage('Profile details updated successfully.')
    } catch {
      setActionError('Unable to update profile. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  if (!user) {
    return null
  }

  const displayName = profile?.name || user.name || 'Student'
  const roleLabel = formatLabel(profile?.role || user.role || 'student')
  const studentId = profile?.student_id || user.student_id || ''
  const isStudent = (profile?.role || user.role) === 'student'
  const initials = getInitials(displayName)

  const avatarUrl =
    profile?.profile_image && !avatarFailed
      ? `${API_BASE_URL}/uploads/profile/${profile.profile_image}`
      : null

  const activeThemeObj =
    THEMES.find((item) => item.id === theme) || THEMES[0]

  return (
    <div className="sr-layout">
      {sidebarOpen && (
        <div
          className="sr-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        aria-label="Student portal navigation"
        className={`sr-sidebar${sidebarOpen ? ' sr-sidebar--open' : ''}`}
      >
        <div className="sr-sidebar-inner">
          <div className="sr-sidebar-header">
            <Link
              to="/dashboard"
              className="sr-brand"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sr-brand-mark" aria-hidden="true">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M12 3L3 7.5L12 12L21 7.5L12 3Z"
                    fill="#FFFFFF"
                  />
                  <path
                    d="M6 10.5V16.5C6 18.433 8.68629 20 12 20C15.3137 20 18 18.433 18 16.5V10.5L12 13.5L6 10.5Z"
                    fill="rgba(255,255,255,0.82)"
                  />
                </svg>
              </span>

              <span className="sr-brand-name">UniCamFlow</span>
            </Link>

            <button
              type="button"
              aria-label="Close navigation menu"
              className="sr-sidebar-close"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          <nav className="sr-nav">
            <Link
              to="/dashboard"
              className="sr-nav-link"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                dashboard
              </span>
              <span>Overview</span>
            </Link>

            <Link
              to="/service-requests"
              className="sr-nav-link"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                assignment
              </span>
              <span>Service Requests</span>
            </Link>

            <Link
              to="/resource-booking"
              className="sr-nav-link"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                event_available
              </span>
              <span>Resource Booking</span>
            </Link>

            <Link
              to="/maintenance"
              className="sr-nav-link"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                build
              </span>
              <span>Maintenance</span>
            </Link>

            <Link
              to="/profile-settings"
              aria-current="page"
              className="sr-nav-link sr-nav-link--active"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                person
              </span>
              <span>Profile Settings</span>
            </Link>
          </nav>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="sr-workspace">
        {/* Top Navigation Bar */}
        <header className="sr-topbar">
          <div className="sr-topbar-inner">
            <div className="sr-topbar-left">
              <button
                type="button"
                aria-label="Open navigation menu"
                className="sr-mobile-menu-btn"
                onClick={() => setSidebarOpen(true)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  menu
                </span>
              </button>

              <div className="sr-topbar-title">
                <span className="sr-topbar-section">My Profile</span>
                <span className="sr-topbar-user">
                  Welcome, {displayName}
                </span>
              </div>
            </div>

            <div className="sr-topbar-right">
              <button
                type="button"
                aria-label={`View notifications (${unreadCount} unread)`}
                className="sr-icon-btn sd-notifications-btn"
                onClick={() => navigate('/notifications')}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  notifications
                </span>

                {unreadCount > 0 && (
                  <span className="sd-unread-badge" aria-hidden="true">
                    {unreadCount}
                  </span>
                )}
              </button>

              <div className="sr-profile-menu" ref={profileMenuRef}>
                <button
                  type="button"
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="true"
                  aria-controls="sp-profile-dropdown"
                  className="sr-profile-trigger"
                  onClick={() => setProfileMenuOpen((open) => !open)}
                >
                  <span className="sr-avatar">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        className="sr-avatar-img"
                        onError={() => setAvatarFailed(true)}
                      />
                    ) : (
                      initials
                    )}
                  </span>

                  <span className="sr-profile-name">{displayName}</span>

                  <span
                    className="material-symbols-outlined sr-chevron"
                    aria-hidden="true"
                  >
                    expand_more
                  </span>
                </button>

                {profileMenuOpen && (
                  <div
                    id="sp-profile-dropdown"
                    role="menu"
                    className="sr-dropdown"
                  >
                    <div className="sr-dropdown-header">
                      <p className="sr-dropdown-name">{displayName}</p>
                      <p className="sr-dropdown-id">
                        {isStudent
                          ? `Student ID · ${studentId || 'Not assigned'}`
                          : roleLabel}
                      </p>
                    </div>

                    <Link
                      to="/profile-settings"
                      role="menuitem"
                      className="sr-dropdown-item"
                      onClick={() => setProfileMenuOpen(false)}
                    >
                      <span
                        className="material-symbols-outlined"
                        aria-hidden="true"
                      >
                        person
                      </span>
                      <span>Profile Settings</span>
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      className="sr-dropdown-item sr-dropdown-item--btn"
                      onClick={clearAuthAndRedirect}
                    >
                      <span
                        className="material-symbols-outlined"
                        aria-hidden="true"
                      >
                        logout
                      </span>
                      <span>Logout</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main id="profile-page" className="sr-main">
          {/* Page Header */}
          <section className="sr-page-header">
            <div>
              <h1>My Profile</h1>
              <p>
                Manage your personal information and account details.
              </p>
            </div>

            {!loading && !loadError && !isEditing && (
              <button
                type="button"
                className="sr-btn sr-btn--primary sr-new-request-btn"
                onClick={handleStartEdit}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  edit
                </span>
                <span>Edit Profile</span>
              </button>
            )}
          </section>

          {actionError && (
            <div
              className="sr-alert sr-alert--danger sr-alert--dismissible"
              role="alert"
            >
              <div className="sr-alert-content">
                <span className="material-symbols-outlined" aria-hidden="true">
                  error
                </span>
                <span>{actionError}</span>
              </div>

              <button
                type="button"
                aria-label="Dismiss error message"
                className="sr-alert-close"
                onClick={() => setActionError('')}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          )}

          {loading ? (
            <section className="sr-card">
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    hourglass_top
                  </span>
                </span>

                <h3>Loading profile...</h3>
                <p>Please wait while we fetch your account details.</p>
              </div>
            </section>
          ) : loadError ? (
            <section className="sr-card">
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--danger">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    error
                  </span>
                </span>

                <h3>Unable to load profile</h3>
                <p>{loadError}</p>

                <button
                  type="button"
                  className="sr-btn sr-btn--primary"
                  onClick={loadProfileData}
                >
                  Try Again
                </button>
              </div>
            </section>
          ) : (
            <>
              {/* Profile Summary Card */}
              <section
                aria-label="Profile Information"
                className="sp-overview-card"
              >
                <div className="sp-overview-identity">
                  <div className="sp-avatar-wrap">
                    <div className="sp-avatar">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt={displayName}
                          onError={() => setAvatarFailed(true)}
                        />
                      ) : (
                        <span>{initials}</span>
                      )}
                    </div>
                  </div>

                  <div className="sp-identity-text">
                    <div className="sp-name-row">
                      <h2>{displayName}</h2>
                      <span className="sp-role-pill">{roleLabel}</span>
                    </div>

                    <p className="sp-email">
                      {profile?.email || user.email}
                    </p>

                    <div className="sp-meta-row">
                      {isStudent && (
                        <span className="sp-meta-item">
                          <span
                            className="material-symbols-outlined"
                            aria-hidden="true"
                          >
                            badge
                          </span>

                          <span className="sp-mono">
                            ID: {studentId || 'Not assigned'}
                          </span>
                        </span>
                      )}

                      <span className="sp-meta-item">
                        <span
                          className="material-symbols-outlined"
                          aria-hidden="true"
                        >
                          school
                        </span>

                        <span>
                          {profile?.department_name ||
                            profile?.academic_department_name ||
                            profile?.service_department_name ||
                            'Not assigned'}
                        </span>
                      </span>

                      {institutionName && (
                        <span className="sp-meta-item">
                          <span
                            className="material-symbols-outlined"
                            aria-hidden="true"
                          >
                            apartment
                          </span>

                          <span>{institutionName}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* Main 2-Column Grid */}
              <div className="sp-stitch-grid">
                {/* Left Column */}
                <div className="sp-left-col">
                  {/* Personal Details Card */}
                  <section
                    aria-label="Personal Details"
                    className="sp-card"
                  >
                    <div className="sp-card-header">
                      <div>
                        <h3>Personal Details</h3>
                        <p>
                          Your university directory and contact information.
                        </p>
                      </div>

                      {isEditing && (
                        <span className="sp-editing-badge">
                          Editing
                        </span>
                      )}
                    </div>

                    <form
                      className="sp-card-body"
                      onSubmit={handleSaveProfile}
                    >
                      <div className="sp-form-grid">
                        {/* Full Name */}
                        <div className="sr-field">
                          <label htmlFor="profile-fullname">
                            Full Name
                          </label>

                          <input
                            ref={nameInputRef}
                            id="profile-fullname"
                            type="text"
                            value={
                              isEditing
                                ? draftName
                                : profile?.name || ''
                            }
                            onChange={(event) => {
                              setActionError('')
                              setDraftName(event.target.value)
                            }}
                            readOnly={!isEditing}
                            required
                            className={
                              isEditing
                                ? 'sp-editable-input--editing'
                                : 'sp-readonly-input'
                            }
                          />
                        </div>

                        {/* Email Address */}
                        <div className="sr-field">
                          <label htmlFor="profile-email">
                            Email Address
                          </label>

                          <input
                            id="profile-email"
                            type="email"
                            value={profile?.email || ''}
                            readOnly
                            className="sp-readonly-input"
                          />
                        </div>

                        {/* Student ID */}
                        {isStudent && (
                          <div className="sr-field">
                            <label htmlFor="profile-student-id">
                              Student ID
                            </label>

                            <input
                              id="profile-student-id"
                              type="text"
                              value={studentId || 'Not assigned'}
                              readOnly
                              className="sp-readonly-input sp-mono"
                            />
                          </div>
                        )}

                        {/* Staff ID */}
                        {!isStudent && profile?.staff_id && (
                          <div className="sr-field">
                            <label htmlFor="profile-staff-id">
                              Staff ID
                            </label>

                            <input
                              id="profile-staff-id"
                              type="text"
                              value={profile.staff_id}
                              readOnly
                              className="sp-readonly-input sp-mono"
                            />
                          </div>
                        )}

                        {/* Department */}
                        <div className="sr-field">
                          <label htmlFor="profile-department">
                            Department
                          </label>

                          <input
                            id="profile-department"
                            type="text"
                            value={
                              profile?.department_name ||
                              profile?.academic_department_name ||
                              profile?.service_department_name ||
                              'Not assigned'
                            }
                            readOnly
                            className="sp-readonly-input"
                          />
                        </div>

                        {/* Academic Program */}
                        {profile?.program_name && (
                          <div className="sr-field">
                            <label htmlFor="profile-program">
                              Academic Program
                            </label>

                            <input
                              id="profile-program"
                              type="text"
                              value={profile.program_name}
                              readOnly
                              className="sp-readonly-input"
                            />
                          </div>
                        )}

                        {/* Institution */}
                        <div className="sr-field">
                          <label htmlFor="profile-institution">
                            Institution
                          </label>

                          <input
                            id="profile-institution"
                            type="text"
                            value={institutionName || 'Not assigned'}
                            readOnly
                            className="sp-readonly-input"
                          />
                        </div>

                        {/* Account Role */}
                        <div className="sr-field">
                          <label htmlFor="profile-account-role">
                            Account Role
                          </label>

                          <input
                            id="profile-account-role"
                            type="text"
                            value={roleLabel}
                            readOnly
                            className="sp-readonly-input"
                          />
                        </div>

                        {/* Member Since */}
                        {profile?.created_at && (
                          <div className="sr-field sp-field-full">
                            <label htmlFor="profile-joined">
                              Member Since
                            </label>

                            <input
                              id="profile-joined"
                              type="text"
                              value={formatDate(profile.created_at)}
                              readOnly
                              className="sp-readonly-input"
                            />
                          </div>
                        )}
                      </div>

                      {isEditing && (
                        <>
                          <span className="sr-field-hint">
                            Only your full name can be edited here. Contact
                            your administrator to update university directory
                            fields.
                          </span>

                          <div className="sp-edit-actions">
                            <button
                              type="button"
                              className="sr-btn sr-btn--secondary"
                              onClick={handleCancelEdit}
                              disabled={saving}
                            >
                              Cancel
                            </button>

                            <button
                              type="submit"
                              className="sr-btn sr-btn--primary"
                              disabled={saving}
                            >
                              {saving ? 'Saving...' : 'Save Changes'}
                            </button>
                          </div>
                        </>
                      )}

                      {successMessage && (
                        <div
                          className="sr-alert sr-alert--success sr-alert--dismissible"
                          role="status"
                        >
                          <div className="sr-alert-content">
                            <span
                              className="material-symbols-outlined"
                              aria-hidden="true"
                            >
                              check_circle
                            </span>

                            <span>{successMessage}</span>
                          </div>

                          <button
                            type="button"
                            aria-label="Dismiss success message"
                            className="sr-alert-close"
                            onClick={() => setSuccessMessage('')}
                          >
                            <span
                              className="material-symbols-outlined"
                              aria-hidden="true"
                            >
                              close
                            </span>
                          </button>
                        </div>
                      )}
                    </form>
                  </section>

                  {/* Security & Session Card */}
                  <section
                    aria-label="Security and Session"
                    className="sp-card"
                  >
                    <div className="sp-card-header">
                      <div>
                        <h3>Security &amp; Session</h3>
                        <p>
                          Manage your password and active session.
                        </p>
                      </div>
                    </div>

                    <div className="sp-card-body">
                      <div className="sp-session-row">
                        <div className="sp-session-text">
                          <strong>Password</strong>
                          <p>
                            Update your password via email reset. In-app
                            password change is not enabled yet.
                          </p>
                        </div>

                        <Link
                          to="/forgot-password"
                          className="sr-btn sr-btn--secondary mt-modal-link"
                        >
                          Reset Password
                        </Link>
                      </div>

                      <div className="sp-session-row">
                        <div className="sp-session-text">
                          <strong>Session</strong>
                          <p>
                            Sign out of your UniCamFlow session.
                          </p>
                        </div>

                        <button
                          type="button"
                          className="sr-btn sp-btn-soft"
                          onClick={clearAuthAndRedirect}
                        >
                          <span
                            className="material-symbols-outlined"
                            aria-hidden="true"
                          >
                            logout
                          </span>

                          <span>Logout</span>
                        </button>
                      </div>
                    </div>
                  </section>
                </div>

                {/* Right Column: Account Settings */}
                <section
                  aria-label="Account Settings"
                  className="sp-card"
                >
                  <div className="sp-card-header">
                    <div>
                      <h3>Account Settings</h3>
                      <p>
                        Customize how UniCamFlow looks across the application.
                      </p>
                    </div>
                  </div>

                  <div className="sp-card-body">
                    <div className="sp-appearance-head">
                      <div>
                        <h4>Appearance</h4>
                        <p>
                          Choose how UniCamFlow looks across the application.
                        </p>
                      </div>

                      <span className="sp-active-theme-pill">
                        Active: {activeThemeObj.name}
                      </span>
                    </div>

                    <div className="sp-theme-grid">
                      {THEMES.map((item) => {
                        const isActive = theme === item.id

                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-pressed={isActive}
                            className={`sp-theme-card${
                              isActive ? ' sp-theme-card--active' : ''
                            }${item.wide ? ' sp-theme-card--wide' : ''}`}
                            onClick={() => setTheme(item.id)}
                          >
                            <div
                              className="sp-theme-preview"
                              style={{ backgroundColor: item.bg }}
                              aria-hidden="true"
                            >
                              <div className="sp-theme-preview-top">
                                <span
                                  className="sp-theme-preview-bar"
                                  style={{
                                    backgroundColor: item.accent
                                  }}
                                />

                                <span
                                  className="sp-theme-preview-dot"
                                  style={{
                                    backgroundColor: item.ink
                                  }}
                                />
                              </div>

                              <div
                                className="sp-theme-preview-surface"
                                style={{
                                  backgroundColor: item.surface
                                }}
                              >
                                <span
                                  className="sp-theme-preview-mini-dot"
                                  style={{
                                    backgroundColor: item.accent
                                  }}
                                />

                                <span
                                  className="sp-theme-preview-line"
                                  style={{
                                    backgroundColor: item.ink
                                  }}
                                />
                              </div>
                            </div>

                            <div className="sp-theme-card-footer">
                              <span className="sp-theme-card-label">
                                <span
                                  className="material-symbols-outlined"
                                  aria-hidden="true"
                                >
                                  {item.icon}
                                </span>

                                <span>{item.name}</span>
                              </span>

                              {isActive && (
                                <span
                                  className="material-symbols-outlined sp-theme-check"
                                  aria-hidden="true"
                                >
                                  check_circle
                                </span>
                              )}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </section>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  )
}

export default ProfileSettings
