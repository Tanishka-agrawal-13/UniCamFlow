
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../App.css'

import AdminDashboard from './AdminDashboard'
import StaffDashboard from './StaffDashboard'
import FacultyDashboard from './FacultyDashboard'

const API_BASE_URL = 'https://unicamflow.onrender.com'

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

function getTodayDateString() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function normalizeDateKey(value) {
  if (!value) return ''

  const str = String(value)

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str
  }

  const date = new Date(str)

  if (Number.isNaN(date.getTime())) return ''

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatDate(value) {
  const key = normalizeDateKey(value)

  if (!key) return '—'

  const [year, month, day] = key.split('-').map(Number)
  const date = new Date(year, month - 1, day)

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

function formatTime(value) {
  if (!value) return ''

  const [hourStr, minuteStr] = String(value).split(':')
  const hour = Number(hourStr)
  const minute = Number(minuteStr)

  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return String(value)
  }

  const period = hour >= 12 ? 'PM' : 'AM'
  const hour12 = hour % 12 || 12

  return `${hour12}:${String(minute).padStart(2, '0')} ${period}`
}

function formatLabel(value) {
  if (!value) return '—'

  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function getRequestStatusTone(status) {
  switch (status) {
    case 'in_progress':
      return 'progress'
    case 'resolved':
      return 'resolved'
    case 'rejected':
    case 'cancelled':
    case 'closed':
      return 'rejected'
    case 'submitted':
    case 'assigned':
    case 'pending':
    default:
      return 'pending'
  }
}

function getBookingStatusTone(status) {
  switch (status) {
    case 'approved':
      return 'resolved'
    case 'rejected':
    case 'cancelled':
      return 'rejected'
    case 'pending':
    default:
      return 'pending'
  }
}

function readStoredAuth() {
  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const storedUser =
    localStorage.getItem('user') ||
    sessionStorage.getItem('user')

  if (!token || !storedUser) {
    return { token: null, user: null }
  }

  try {
    return { token, user: JSON.parse(storedUser) }
  } catch {
    return { token: null, user: null }
  }
}

function Dashboard() {
  const navigate = useNavigate()

  const [{ token, user }] = useState(readStoredAuth)

  const [profile, setProfile] = useState(null)
  const [requests, setRequests] = useState([])
  const [bookings, setBookings] = useState([])
  const [loadingData, setLoadingData] = useState(true)
  const [dataError, setDataError] = useState('')
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const profileMenuRef = useRef(null)

  const [theme, setTheme] = useState(
    () => localStorage.getItem('unicamflow-theme') || 'light'
  )

  // Redirect if user is not logged in
  useEffect(() => {
    if (!user) {
      navigate('/login')
    }
  }, [user, navigate])

  // Apply theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('unicamflow-theme', theme)
  }, [theme])

  // Fetch unread notifications
  useEffect(() => {
    const storedToken =
      localStorage.getItem('token') ||
      sessionStorage.getItem('token')

    if (!storedToken) return

    const fetchUnreadCount = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/notifications/unread-count`,
          {
            headers: {
              Authorization: `Bearer ${storedToken}`
            }
          }
        )

        if (!response.ok) {
          throw new Error('Failed to fetch unread count')
        }

        const data = await response.json()
        setUnreadCount(Number(data.unread_count) || 0)
      } catch (error) {
        console.error('Unread count error:', error)
      }
    }

    fetchUnreadCount()
  }, [])

  // Fetch dashboard data
  useEffect(() => {
    if (!token || !user) return

    let cancelled = false

    const handleUnauthorized = () => {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      sessionStorage.removeItem('token')
      sessionStorage.removeItem('user')
      navigate('/login')
    }

    const fetchDashboardData = async () => {
      setDataError('')

      const headers = {
        Authorization: `Bearer ${token}`
      }

      try {
        const [
          profileResult,
          requestsResult,
          bookingsResult
        ] = await Promise.allSettled([
          fetch(`${API_BASE_URL}/api/profile`, { headers }),
          fetch(`${API_BASE_URL}/api/service-requests/my`, { headers }),
          fetch(`${API_BASE_URL}/api/bookings/my`, { headers })
        ])

        if (cancelled) return

        const results = [
          profileResult,
          requestsResult,
          bookingsResult
        ]

        const authFailed = results.some(
          (result) =>
            result.status === 'fulfilled' &&
            result.value.status === 401
        )

        if (authFailed) {
          handleUnauthorized()
          return
        }

        const errors = []

        if (
          profileResult.status === 'fulfilled' &&
          profileResult.value.ok
        ) {
          const data = await profileResult.value.json()

          if (!cancelled && data.profile) {
            setProfile(data.profile)
            setAvatarFailed(false)
          }
        } else {
          errors.push('profile')
        }

        if (
          requestsResult.status === 'fulfilled' &&
          requestsResult.value.ok
        ) {
          const data = await requestsResult.value.json()

          if (!cancelled && Array.isArray(data.requests)) {
            setRequests(data.requests)
          }
        } else {
          errors.push('service requests')
        }

        if (
          bookingsResult.status === 'fulfilled' &&
          bookingsResult.value.ok
        ) {
          const data = await bookingsResult.value.json()

          if (!cancelled && Array.isArray(data.bookings)) {
            setBookings(data.bookings)
          }
        } else {
          errors.push('bookings')
        }

        if (!cancelled && errors.length > 0) {
          setDataError(
            `Unable to load ${errors.join(', ')}. Make sure the backend server is running.`
          )
        }
      } catch {
        if (!cancelled) {
          setDataError(
            'Unable to connect to the server. Make sure the backend server is running.'
          )
        }
      } finally {
        if (!cancelled) {
          setLoadingData(false)
        }
      }
    }

    fetchDashboardData()

    return () => {
      cancelled = true
    }
  }, [navigate, token, user])

  // Profile menu and keyboard events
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

  const handleThemeToggle = () => {
    setTheme((currentTheme) =>
      currentTheme === 'light' ? 'dark' : 'light'
    )
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')
    navigate('/login')
  }

  const pendingRequestsCount = useMemo(
    () =>
      requests.filter(
        (req) =>
          req.status === 'submitted' ||
          req.status === 'assigned'
      ).length,
    [requests]
  )

  const upcomingBookings = useMemo(() => {
    const todayKey = getTodayDateString()

    return bookings
      .filter((booking) => {
        const isActiveStatus =
          booking.status === 'pending' ||
          booking.status === 'approved'

        const bookingKey = normalizeDateKey(booking.booking_date)

        return (
          isActiveStatus &&
          bookingKey &&
          bookingKey >= todayKey
        )
      })
      .sort((a, b) => {
        const dateA = normalizeDateKey(a.booking_date)
        const dateB = normalizeDateKey(b.booking_date)

        if (dateA !== dateB) {
          return dateA.localeCompare(dateB)
        }

        return String(a.start_time || '').localeCompare(
          String(b.start_time || '')
        )
      })
  }, [bookings])

  const recentRequests = useMemo(
    () => requests.slice(0, 5),
    [requests]
  )

  const displayedUpcomingBookings = useMemo(
    () => upcomingBookings.slice(0, 4),
    [upcomingBookings]
  )

  if (!user) {
    return null
  }

  // Admin dashboard
  if (user.role === 'admin') {
    return (
      <AdminDashboard
        user={user}
        onLogout={handleLogout}
        theme={theme}
        onThemeToggle={handleThemeToggle}
        unreadCount={unreadCount}
      />
    )
  }

  // Faculty dashboard
  if (user.role === 'staff' && user.is_faculty) {
    return (
      <FacultyDashboard
        user={user}
        onLogout={handleLogout}
        theme={theme}
        onThemeToggle={handleThemeToggle}
        unreadCount={unreadCount}
      />
    )
  }

  // Staff dashboard
  if (user.role === 'staff') {
    return (
      <StaffDashboard
        user={user}
        onLogout={handleLogout}
        theme={theme}
        onThemeToggle={handleThemeToggle}
        unreadCount={unreadCount}
      />
    )
  }

  // Student dashboard
  const displayName = profile?.name || user.name || 'Student'
  const firstName = displayName.trim().split(/\s+/)[0] || displayName
  const studentId = profile?.student_id || user.student_id || 'Not assigned'
  const departmentLabel = profile?.department_name || 'Student Portal'
  const initials = getInitials(displayName)

  const avatarUrl =
    profile?.profile_image && !avatarFailed
      ? `${API_BASE_URL}/uploads/profile/${profile.profile_image}`
      : null

  const accountDetails = profile
    ? [
        {
          label: 'Student ID',
          value: profile.student_id || 'Not assigned'
        },
        profile.email
          ? { label: 'Email', value: profile.email }
          : null,
        profile.role
          ? { label: 'Role', value: formatLabel(profile.role) }
          : null
      ].filter(Boolean)
    : []

  return (
    <div className="sd-layout">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="sd-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        aria-label="Student portal navigation"
        className={`sd-sidebar${sidebarOpen ? ' sd-sidebar--open' : ''}`}
      >
        <div className="sd-sidebar-inner">
          <div className="sd-sidebar-header">
            <Link
              to="/dashboard"
              className="sd-brand"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sd-brand-mark" aria-hidden="true">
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
                    fill="#EEE8FF"
                  />
                </svg>
              </span>

              <span className="sd-brand-name">UniCamFlow</span>
            </Link>

            <button
              type="button"
              aria-label="Close navigation menu"
              className="sd-sidebar-close"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          <nav className="sd-nav">
            <Link
              to="/dashboard"
              aria-current="page"
              className="sd-nav-link sd-nav-link--active"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                dashboard
              </span>
              <span>Overview</span>
            </Link>

            <Link
              to="/service-requests"
              className="sd-nav-link"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                assignment
              </span>
              <span>Service Requests</span>
            </Link>

            <Link
              to="/resource-booking"
              className="sd-nav-link"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                event_available
              </span>
              <span>Resource Booking</span>
            </Link>

            <Link
              to="/maintenance"
              className="sd-nav-link"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                build
              </span>
              <span>Maintenance</span>
            </Link>

            <Link
              to="/profile-settings"
              className="sd-nav-link"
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

      {/* Main Workspace Area */}
      <div className="sd-workspace">
        {/* Top Navigation Bar */}
        <header className="sd-header">
          <div className="sd-header-inner">
            <div className="sd-header-left">
              <button
                type="button"
                aria-label="Open navigation menu"
                className="sd-mobile-menu-btn"
                onClick={() => setSidebarOpen(true)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  menu
                </span>
              </button>

              <div className="sd-header-title">
                <h1>Dashboard</h1>
                <p>Welcome, {displayName}</p>
              </div>
            </div>

            <div className="sd-header-right">
              {/* Theme Toggle */}
              <button
                type="button"
                aria-label={
                  theme === 'light'
                    ? 'Switch to dark mode'
                    : 'Switch to light mode'
                }
                title={
                  theme === 'light'
                    ? 'Switch to dark mode'
                    : 'Switch to light mode'
                }
                className="sd-icon-btn"
                onClick={handleThemeToggle}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  {theme === 'light' ? 'dark_mode' : 'light_mode'}
                </span>
              </button>

              {/* Notifications */}
              <button
                type="button"
                aria-label={`View notifications (${unreadCount} unread)`}
                className="sd-icon-btn sd-notifications-btn"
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

              {/* Profile Dropdown */}
              <div className="sd-profile-menu" ref={profileMenuRef}>
                <button
                  type="button"
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="true"
                  aria-controls="sd-profile-dropdown"
                  className="sd-profile-trigger"
                  onClick={() =>
                    setProfileMenuOpen((open) => !open)
                  }
                >
                  <span className="sd-avatar">
                    {avatarUrl ? (
                      <img
                        src={avatarUrl}
                        alt={displayName}
                        className="sd-avatar-img"
                        onError={() => setAvatarFailed(true)}
                      />
                    ) : (
                      initials
                    )}
                  </span>

                  <span className="sd-profile-trigger-name">
                    {displayName}
                  </span>

                  <span
                    className="material-symbols-outlined sd-chevron"
                    aria-hidden="true"
                  >
                    expand_more
                  </span>
                </button>

                {profileMenuOpen && (
                  <div
                    id="sd-profile-dropdown"
                    role="menu"
                    className="sd-dropdown"
                  >
                    <div className="sd-dropdown-header">
                      <p className="sd-dropdown-name">{displayName}</p>
                      <p className="sd-dropdown-id">
                        Student ID · {studentId}
                      </p>
                    </div>

                    <Link
                      to="/profile-settings"
                      role="menuitem"
                      className="sd-dropdown-item"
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
                      className="sd-dropdown-item sd-dropdown-item--btn"
                      onClick={handleLogout}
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

        {/* Main Dashboard Content */}
        <main id="overview" className="sd-main">
          {dataError && (
            <div className="sd-error-banner" role="alert">
              <span className="material-symbols-outlined" aria-hidden="true">
                error
              </span>
              <span>{dataError}</span>
            </div>
          )}

          {/* Welcome Section */}
          <section
            aria-label="Welcome"
            className="sd-welcome-card"
          >
            <div className="sd-welcome-text">
              <span className="sd-dept-pill">
                <span className="material-symbols-outlined" aria-hidden="true">
                  school
                </span>
                <span>{departmentLabel}</span>
              </span>

              <h2>Welcome, {firstName}!</h2>

              {accountDetails.length > 0 && (
                <div className="sd-welcome-meta">
                  {accountDetails.map((item) => (
                    <span
                      key={item.label}
                      className="sd-welcome-meta-item"
                    >
                      <strong>{item.label}:</strong> {item.value}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="sd-welcome-visual" aria-hidden="true">
              <svg
                width="112"
                height="72"
                viewBox="0 0 112 72"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect x="8" y="22" width="44" height="42" rx="8" fill="#FFFFFF" />
                <rect x="16" y="32" width="28" height="6" rx="3" fill="#EEE8FF" />
                <rect x="16" y="44" width="20" height="6" rx="3" fill="#8B7CFF" />
                <rect x="60" y="10" width="44" height="54" rx="8" fill="#6D5DFC" />
                <circle cx="82" cy="28" r="9" fill="#EEE8FF" />
                <rect x="70" y="44" width="24" height="5" rx="2.5" fill="#FFFFFF" />
                <rect x="74" y="53" width="16" height="4" rx="2" fill="#EEE8FF" />
              </svg>
            </div>
          </section>

          {/* Overview Summary Cards */}
          <section
            aria-label="Activity Summary"
            className="sd-kpi-grid"
          >
            <article className="sd-kpi-card">
              <div className="sd-kpi-top">
                <span className="sd-kpi-label">
                  My Service Requests
                </span>
                <span className="sd-kpi-icon">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    assignment
                  </span>
                </span>
              </div>

              <div className="sd-kpi-bottom">
                <p className="sd-kpi-value">
                  {loadingData ? '—' : requests.length}
                </p>
                <span className="sd-kpi-meta">
                  Total submitted
                </span>
              </div>
            </article>

            <article className="sd-kpi-card">
              <div className="sd-kpi-top">
                <span className="sd-kpi-label">
                  Pending Requests
                </span>
                <span className="sd-kpi-icon">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    hourglass_top
                  </span>
                </span>
              </div>

              <div className="sd-kpi-bottom">
                <p className="sd-kpi-value">
                  {loadingData ? '—' : pendingRequestsCount}
                </p>
                <span className="sd-status-pill sd-status-pill--pending">
                  Awaiting action
                </span>
              </div>
            </article>

            <article className="sd-kpi-card">
              <div className="sd-kpi-top">
                <span className="sd-kpi-label">
                  My Bookings
                </span>
                <span className="sd-kpi-icon">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    event_note
                  </span>
                </span>
              </div>

              <div className="sd-kpi-bottom">
                <p className="sd-kpi-value">
                  {loadingData ? '—' : bookings.length}
                </p>
                <span className="sd-kpi-meta">
                  Total bookings
                </span>
              </div>
            </article>

            <article className="sd-kpi-card">
              <div className="sd-kpi-top">
                <span className="sd-kpi-label">
                  Upcoming Bookings
                </span>
                <span className="sd-kpi-icon">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    event_available
                  </span>
                </span>
              </div>

              <div className="sd-kpi-bottom">
                <p className="sd-kpi-value">
                  {loadingData ? '—' : upcomingBookings.length}
                </p>
                <span className="sd-status-pill sd-status-pill--soft">
                  Scheduled
                </span>
              </div>
            </article>
          </section>

          {/* Quick Actions Section */}
          <section
            aria-label="Quick Actions"
            className="sd-section"
          >
            <h2 className="sd-section-title">Quick Actions</h2>

            <div className="sd-actions-grid">
              <article className="sd-action-card">
                <div className="sd-action-body">
                  <div className="sd-action-icon">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      meeting_room
                    </span>
                  </div>
                  <h3>Book a Resource</h3>
                  <p>Find and reserve campus facilities.</p>
                </div>

                <div>
                  <button
                    type="button"
                    className="sd-primary-btn"
                    onClick={() => navigate('/resource-booking')}
                  >
                    Book Resource
                  </button>
                </div>
              </article>

              <article className="sd-action-card">
                <div className="sd-action-body">
                  <div className="sd-action-icon">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      support_agent
                    </span>
                  </div>
                  <h3>Submit a Request</h3>
                  <p>Contact university departments.</p>
                </div>

                <div>
                  <button
                    type="button"
                    className="sd-primary-btn"
                    onClick={() => navigate('/service-requests')}
                  >
                    New Request
                  </button>
                </div>
              </article>

              <article className="sd-action-card">
                <div className="sd-action-body">
                  <div className="sd-action-icon">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      handyman
                    </span>
                  </div>
                  <h3>Report an Issue</h3>
                  <p>Report maintenance problems.</p>
                </div>

                <div>
                  <button
                    type="button"
                    className="sd-primary-btn"
                    onClick={() => navigate('/maintenance')}
                  >
                    Report Issue
                  </button>
                </div>
              </article>
            </div>
          </section>

          {/* Recent Service Requests & Upcoming Bookings */}
          <div className="sd-activity-grid">
            {/* Recent Service Requests Table */}
            <section className="sd-panel sd-panel--requests">
              <div className="sd-panel-header">
                <h2>Recent Service Requests</h2>
                <Link
                  to="/service-requests"
                  className="sd-panel-link"
                >
                  View All Requests
                </Link>
              </div>

              {loadingData ? (
                <div className="sd-loading-state">
                  Loading service requests...
                </div>
              ) : recentRequests.length > 0 ? (
                <div className="sd-table-wrap">
                  <table className="sd-table">
                    <thead>
                      <tr>
                        <th>Request ID</th>
                        <th>Subject</th>
                        <th>Department</th>
                        <th>Priority</th>
                        <th>Status</th>
                        <th>Date</th>
                      </tr>
                    </thead>

                    <tbody>
                      {recentRequests.map((req) => (
                        <tr key={req.request_id}>
                          <td className="sd-cell-mono">
                            REQ-{req.request_id}
                          </td>
                          <td className="sd-cell-subject">
                            {req.subject}
                          </td>
                          <td className="sd-cell-muted">
                            {req.department_name}
                          </td>
                          <td className="sd-cell-muted">
                            {formatLabel(req.priority)}
                          </td>
                          <td>
                            <span
                              className={`sd-status-pill sd-status-pill--${getRequestStatusTone(
                                req.status
                              )}`}
                            >
                              {formatLabel(req.status)}
                            </span>
                          </td>
                          <td className="sd-cell-date">
                            {formatDate(req.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="sd-empty-state">
                  <div className="sd-empty-icon">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      inbox
                    </span>
                  </div>

                  <div className="sd-empty-copy">
                    <h3>No service requests yet</h3>
                    <p>
                      When you submit a request to a university department,
                      you can track its progress right here.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="sd-primary-btn sd-primary-btn--lg"
                    onClick={() => navigate('/service-requests')}
                  >
                    Submit a Request
                  </button>
                </div>
              )}
            </section>

            {/* Upcoming Bookings List */}
            <section className="sd-panel sd-panel--bookings">
              <div className="sd-panel-header">
                <h2>Upcoming Bookings</h2>
                <Link
                  to="/resource-booking"
                  className="sd-panel-link"
                >
                  View All Bookings
                </Link>
              </div>

              {loadingData ? (
                <div className="sd-loading-state">
                  Loading bookings...
                </div>
              ) : displayedUpcomingBookings.length > 0 ? (
                <div className="sd-bookings-list">
                  {displayedUpcomingBookings.map((booking) => (
                    <article
                      key={booking.booking_id}
                      className="sd-booking-item"
                    >
                      <div className="sd-booking-top">
                        <h3>{booking.resource_name}</h3>
                        <span
                          className={`sd-status-pill sd-status-pill--${getBookingStatusTone(
                            booking.status
                          )}`}
                        >
                          {formatLabel(booking.status)}
                        </span>
                      </div>

                      <div className="sd-booking-meta">
                        <span>
                          {formatDate(booking.booking_date)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {formatTime(booking.start_time)} –{' '}
                          {formatTime(booking.end_time)}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="sd-empty-state">
                  <div className="sd-empty-icon">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      event_busy
                    </span>
                  </div>

                  <div className="sd-empty-copy sd-empty-copy--narrow">
                    <h3>No upcoming bookings</h3>
                    <p>
                      Reserve a classroom, lab, or study room to see your
                      upcoming schedule here.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="sd-primary-btn sd-primary-btn--lg"
                    onClick={() => navigate('/resource-booking')}
                  >
                    Book a Resource
                  </button>
                </div>
              )}
            </section>
          </div>
        </main>
      </div>
    </div>
  )
}

export default Dashboard
