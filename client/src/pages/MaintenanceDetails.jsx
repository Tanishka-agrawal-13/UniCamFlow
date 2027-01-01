import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import '../App.css'

const API_BASE_URL = 'https://unicamflow.onrender.com'

const PROGRESS_STEPS = [
  { key: 'reported', label: 'Reported' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' }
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

function getInitials(name) {
  if (!name || typeof name !== 'string') return 'S'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'S'
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase()
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase()
}

function formatLabel(value) {
  if (!value) return '—'
  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

function getStatusVariant(status) {
  switch (status) {
    case 'resolved':
      return 'resolved'
    case 'in_progress':
      return 'progress'
    case 'rejected':
      return 'rejected'
    case 'assigned':
    case 'reported':
    default:
      return 'pending'
  }
}

function getPriorityVariant(priority) {
  switch (priority) {
    case 'urgent':
      return 'urgent'
    case 'high':
      return 'high'
    case 'low':
      return 'low'
    case 'medium':
    default:
      return 'medium'
  }
}

function getProgressIndex(status) {
  const index = PROGRESS_STEPS.findIndex((step) => step.key === status)
  return index >= 0 ? index : 0
}

function MaintenanceDetails() {
  const navigate = useNavigate()
  const { ticketId } = useParams()

  const [{ token, user }] = useState(readStoredAuth)
  const [profile, setProfile] = useState(null)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)

  const [theme, setTheme] = useState(
    () => localStorage.getItem('unicamflow-theme') || 'light'
  )

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const profileMenuRef = useRef(null)

  const [ticket, setTicket] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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

  const fetchTicket = useCallback(async () => {
    if (!token) return

    setLoading(true)
    setError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/maintenance/${ticketId}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      )

      if (response.status === 401) {
        clearAuthAndRedirect()
        return
      }

      const data = await response.json()

      if (!response.ok) {
        setError(data.message || 'Failed to load maintenance ticket.')
        return
      }

      setTicket(data.ticket || null)
    } catch {
      setError('Something went wrong while loading the ticket.')
    } finally {
      setLoading(false)
    }
  }, [token, ticketId, clearAuthAndRedirect])

  useEffect(() => {
    if (!token || !user) {
      navigate('/login')
      return
    }

    let cancelled = false
    const headers = { Authorization: `Bearer ${token}` }

    const loadAll = async () => {
      const [ticketResult, profileResult, unreadResult] =
        await Promise.allSettled([
          fetch(`${API_BASE_URL}/api/maintenance/${ticketId}`, { headers }),
          fetch(`${API_BASE_URL}/api/profile`, { headers }),
          fetch(`${API_BASE_URL}/api/notifications/unread-count`, { headers })
        ])

      if (cancelled) return

      const authFailed = [ticketResult, profileResult, unreadResult].some(
        (result) =>
          result.status === 'fulfilled' && result.value.status === 401
      )

      if (authFailed) {
        clearAuthAndRedirect()
        return
      }

      if (ticketResult.status === 'fulfilled') {
        try {
          const data = await ticketResult.value.json()
          if (!cancelled) {
            if (ticketResult.value.ok) {
              setTicket(data.ticket || null)
            } else {
              setError(data.message || 'Failed to load maintenance ticket.')
            }
          }
        } catch {
          if (!cancelled) {
            setError('Failed to load maintenance ticket.')
          }
        }
      } else if (!cancelled) {
        setError('Something went wrong while loading the ticket.')
      }

      if (profileResult.status === 'fulfilled' && profileResult.value.ok) {
        try {
          const data = await profileResult.value.json()
          if (!cancelled && data.profile) {
            setProfile(data.profile)
            setAvatarFailed(false)
          }
        } catch {
          // Fallback to stored user
        }
      }

      if (unreadResult.status === 'fulfilled' && unreadResult.value.ok) {
        try {
          const data = await unreadResult.value.json()
          if (!cancelled) {
            setUnreadCount(Number(data.unread_count) || 0)
          }
        } catch {
          // Ignore badge errors
        }
      }

      if (!cancelled) {
        setLoading(false)
      }
    }

    loadAll()

    return () => {
      cancelled = true
    }
  }, [token, user, ticketId, navigate, clearAuthAndRedirect])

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

  if (!user) {
    return null
  }

  const displayName = profile?.name || user.name || 'Student'
  const studentId = profile?.student_id || user.student_id || 'Not assigned'
  const initials = getInitials(displayName)
  const avatarUrl =
    profile?.profile_image && !avatarFailed
      ? `${API_BASE_URL}/uploads/profile/${profile.profile_image}`
      : null

  const activeProgressIndex = ticket ? getProgressIndex(ticket.status) : 0

  return (
    <div className="sr-layout">
      {sidebarOpen && (
        <div
          className="sr-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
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
              aria-current="page"
              className="sr-nav-link sr-nav-link--active"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                build
              </span>
              <span>Maintenance</span>
            </Link>

            <Link
              to="/profile-settings"
              className="sr-nav-link"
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
                <span className="sr-topbar-section">Maintenance Details</span>
                <span className="sr-topbar-user">Welcome, {displayName}</span>
              </div>
            </div>

            <div className="sr-topbar-right">
              <button
                type="button"
                aria-label={
                  theme === 'light'
                    ? 'Switch to dark mode'
                    : 'Switch to light mode'
                }
                className="sr-icon-btn"
                onClick={() =>
                  setTheme((current) =>
                    current === 'light' ? 'dark' : 'light'
                  )
                }
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  {theme === 'light' ? 'dark_mode' : 'light_mode'}
                </span>
              </button>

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
                  aria-controls="mtd-profile-dropdown"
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
                    id="mtd-profile-dropdown"
                    role="menu"
                    className="sr-dropdown"
                  >
                    <div className="sr-dropdown-header">
                      <p className="sr-dropdown-name">{displayName}</p>
                      <p className="sr-dropdown-id">
                        Student ID · {studentId}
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

        <main className="sr-main">
          <section className="sr-page-header">
            <div>
              <h1>
                {ticket ? `Ticket MNT-${ticket.ticket_id}` : 'Maintenance Ticket'}
              </h1>
              <p>
                View full ticket details, current status, and update history.
              </p>
            </div>

            <Link
              to="/maintenance"
              className="sr-btn sr-btn--secondary mt-modal-link"
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                arrow_back
              </span>
              <span>Back to Maintenance</span>
            </Link>
          </section>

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
                <h3>Loading ticket details...</h3>
                <p>Please wait while we fetch this maintenance ticket.</p>
              </div>
            </section>
          ) : error || !ticket ? (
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
                <h3>Ticket could not be loaded</h3>
                <p>{error || 'Maintenance ticket not found.'}</p>
                <div className="sr-form-buttons">
                  <button
                    type="button"
                    className="sr-btn sr-btn--secondary"
                    onClick={() => navigate('/maintenance')}
                  >
                    Back to Maintenance
                  </button>
                  <button
                    type="button"
                    className="sr-btn sr-btn--primary"
                    onClick={fetchTicket}
                  >
                    Try Again
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <div className="mt-details-grid">
              {/* Primary Ticket Card */}
              <section className="mt-details-card">
                <div className="mt-details-head">
                  <div>
                    <span className="sr-cell-id">MNT-{ticket.ticket_id}</span>
                    <h2>{ticket.issue_category}</h2>
                  </div>

                  <span
                    className={`sr-status-badge sr-status-badge--${getStatusVariant(
                      ticket.status
                    )}`}
                  >
                    {formatLabel(ticket.status)}
                  </span>
                </div>

                <div>
                  <span className="mt-section-label">Description</span>
                  <p className="mt-details-desc" style={{ marginTop: '6px' }}>
                    {ticket.description}
                  </p>
                </div>

                <div className="mt-section-block">
                  <span className="mt-section-label">Request Progress</span>

                  {ticket.status === 'rejected' ? (
                    <div className="mt-rejected-notice" role="status">
                      <span
                        className="material-symbols-outlined"
                        aria-hidden="true"
                      >
                        cancel
                      </span>
                      <span>
                        This maintenance ticket was rejected. Check the
                        resolution notes or update history for more context.
                      </span>
                    </div>
                  ) : (
                    <div className="mt-progress" aria-label="Status progress">
                      {PROGRESS_STEPS.map((step, index) => {
                        const isDone =
                          ticket.status === 'resolved' ||
                          index < activeProgressIndex
                        const isCurrent =
                          ticket.status !== 'resolved' &&
                          index === activeProgressIndex

                        return (
                          <div
                            key={step.key}
                            className={`mt-progress-step${
                              isDone ? ' mt-progress-step--done' : ''
                            }${isCurrent ? ' mt-progress-step--current' : ''}`}
                          >
                            <span
                              className="mt-progress-dot"
                              aria-hidden="true"
                            >
                              {isDone ? (
                                <span className="material-symbols-outlined">
                                  check
                                </span>
                              ) : (
                                index + 1
                              )}
                            </span>
                            <span className="mt-progress-label">
                              {step.label}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div className="sr-details-grid">
                  <div className="sr-detail-item">
                    <span className="sr-detail-label">
                      Resource / Location
                    </span>
                    <span className="sr-detail-value">
                      {ticket.location_description ||
                        ticket.resource_name ||
                        'General campus issue'}
                    </span>
                  </div>

                  {ticket.room_number && (
                    <div className="sr-detail-item">
                      <span className="sr-detail-label">Room Number</span>
                      <span className="sr-detail-value">
                        {ticket.room_number}
                      </span>
                    </div>
                  )}

                  {ticket.resource_type && (
                    <div className="sr-detail-item">
                      <span className="sr-detail-label">Resource Type</span>
                      <span className="sr-detail-value">
                        {formatLabel(ticket.resource_type)}
                      </span>
                    </div>
                  )}

                  {ticket.location && (
                    <div className="sr-detail-item">
                      <span className="sr-detail-label">Campus Location</span>
                      <span className="sr-detail-value">{ticket.location}</span>
                    </div>
                  )}

                  <div className="sr-detail-item">
                    <span className="sr-detail-label">Priority</span>
                    <span
                      className={`sr-priority sr-priority--${getPriorityVariant(
                        ticket.priority
                      )}`}
                    >
                      {formatLabel(ticket.priority)}
                    </span>
                  </div>

                  <div className="sr-detail-item">
                    <span className="sr-detail-label">Status</span>
                    <span className="sr-detail-value">
                      {formatLabel(ticket.status)}
                    </span>
                  </div>

                  <div className="sr-detail-item">
                    <span className="sr-detail-label">Reported On</span>
                    <span className="sr-detail-value">
                      {formatDateTime(ticket.created_at)}
                    </span>
                  </div>

                  <div className="sr-detail-item">
                    <span className="sr-detail-label">Last Updated</span>
                    <span className="sr-detail-value">
                      {formatDateTime(ticket.updated_at)}
                    </span>
                  </div>

                  {ticket.resolved_at && (
                    <div className="sr-detail-item sr-detail-item--full">
                      <span className="sr-detail-label">Resolved On</span>
                      <span className="sr-detail-value">
                        {formatDateTime(ticket.resolved_at)}
                      </span>
                    </div>
                  )}
                </div>

                {ticket.resolution_notes && (
                  <div className="mt-section-block">
                    <span className="mt-section-label">Resolution Notes</span>
                    <div className="mt-resolution-box">
                      {ticket.resolution_notes}
                    </div>
                  </div>
                )}
              </section>

              {/* Update History Card */}
              <section className="mt-details-card">
                <div className="mt-details-head">
                  <div>
                    <span className="mt-section-label">Activity Log</span>
                    <h2>Update History</h2>
                  </div>

                  <span className="sr-count-label">
                    {ticket.updates?.length || 0}{' '}
                    {(ticket.updates?.length || 0) === 1 ? 'update' : 'updates'}
                  </span>
                </div>

                {ticket.updates && ticket.updates.length > 0 ? (
                  <div className="mt-timeline">
                    {ticket.updates.map((update) => (
                      <div
                        key={update.update_id}
                        className="mt-timeline-item"
                      >
                        <div className="mt-timeline-top">
                          <span className="mt-timeline-author">
                            <span>{update.updated_by || 'Staff'}</span>
                            {update.updated_by_role && (
                              <span className="mt-role-tag">
                                {update.updated_by_role}
                              </span>
                            )}
                          </span>

                          <span
                            className={`sr-status-badge sr-status-badge--${getStatusVariant(
                              update.status
                            )}`}
                          >
                            {formatLabel(update.status)}
                          </span>
                        </div>

                        {update.remarks && (
                          <p className="mt-timeline-remarks">
                            {update.remarks}
                          </p>
                        )}

                        <span className="mt-timeline-time">
                          {formatDateTime(update.created_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-timeline-empty">
                    No updates have been posted for this ticket yet.
                  </p>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

export default MaintenanceDetails
