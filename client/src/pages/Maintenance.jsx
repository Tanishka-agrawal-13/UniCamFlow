import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../App.css'

const API_BASE_URL = 'https://unicamflow.onrender.com'

const ISSUE_CATEGORIES = [
  'Electrical',
  'Furniture',
  'Cleanliness',
  'Air Conditioning',
  'Plumbing',
  'Internet / Network',
  'Equipment',
  'Safety',
  'Other'
]

const PROGRESS_STEPS = [
  { key: 'reported', label: 'Reported' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'resolved', label: 'Resolved' }
]

const INITIAL_FORM_DATA = {
  resource_id: '',
  location_description: '',
  issue_category: '',
  description: '',
  priority: 'medium'
}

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

function getLocationDisplay(ticket) {
  if (ticket.location_description) {
    return { main: ticket.location_description, sub: 'Custom location' }
  }

  if (ticket.resource_name) {
    const subParts = []
    if (ticket.room_number) subParts.push(`Room ${ticket.room_number}`)
    if (ticket.location) subParts.push(ticket.location)
    if (!subParts.length && ticket.resource_type) {
      subParts.push(formatLabel(ticket.resource_type))
    }
    return {
      main: ticket.resource_name,
      sub: subParts.join(' · ')
    }
  }

  return { main: 'General campus issue', sub: '' }
}

function getProgressIndex(status) {
  const index = PROGRESS_STEPS.findIndex((step) => step.key === status)
  return index >= 0 ? index : 0
}

function Maintenance() {
  const navigate = useNavigate()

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

  const [resources, setResources] = useState([])
  const [loadingResources, setLoadingResources] = useState(false)
  const [resourcesError, setResourcesError] = useState('')

  const [tickets, setTickets] = useState([])
  const [loadingTickets, setLoadingTickets] = useState(true)
  const [ticketsError, setTicketsError] = useState('')

  const [reportModalOpen, setReportModalOpen] = useState(false)
  const [formData, setFormData] = useState(INITIAL_FORM_DATA)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState('')

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')

  const [selectedTicket, setSelectedTicket] = useState(null)
  const [loadingDetails, setLoadingDetails] = useState(false)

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

  const fetchMyTickets = useCallback(async () => {
    if (!token) return

    setLoadingTickets(true)
    setTicketsError('')

    try {
      const response = await fetch(`${API_BASE_URL}/api/maintenance/my`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (response.status === 401) {
        clearAuthAndRedirect()
        return
      }

      const data = await response.json()

      if (!response.ok) {
        setTicketsError(data.message || 'Failed to load maintenance tickets.')
        return
      }

      setTickets(Array.isArray(data.tickets) ? data.tickets : [])
    } catch {
      setTicketsError(
        'Unable to load maintenance tickets. Please check your connection and try again.'
      )
    } finally {
      setLoadingTickets(false)
    }
  }, [token, clearAuthAndRedirect])

  useEffect(() => {
    if (!token || !user) {
      navigate('/login')
      return
    }

    let cancelled = false
    const headers = { Authorization: `Bearer ${token}` }

    const loadInitialData = async () => {
      setLoadingResources(true)
      setResourcesError('')
      setTicketsError('')

      const [resourcesResult, ticketsResult, profileResult, unreadResult] =
        await Promise.allSettled([
          fetch(`${API_BASE_URL}/api/maintenance/resources`, { headers }),
          fetch(`${API_BASE_URL}/api/maintenance/my`, { headers }),
          fetch(`${API_BASE_URL}/api/profile`, { headers }),
          fetch(`${API_BASE_URL}/api/notifications/unread-count`, { headers })
        ])

      if (cancelled) return

      const authFailed = [
        resourcesResult,
        ticketsResult,
        profileResult,
        unreadResult
      ].some(
        (result) =>
          result.status === 'fulfilled' && result.value.status === 401
      )

      if (authFailed) {
        clearAuthAndRedirect()
        return
      }

      if (resourcesResult.status === 'fulfilled') {
        try {
          const data = await resourcesResult.value.json()
          if (!cancelled) {
            if (resourcesResult.value.ok) {
              setResources(Array.isArray(data.resources) ? data.resources : [])
            } else {
              setResourcesError(
                data.message || 'Failed to load campus resources.'
              )
            }
          }
        } catch {
          if (!cancelled) {
            setResourcesError('Failed to load campus resources.')
          }
        }
      } else if (!cancelled) {
        setResourcesError('Unable to load campus resources.')
      }

      if (!cancelled) {
        setLoadingResources(false)
      }

      if (ticketsResult.status === 'fulfilled') {
        try {
          const data = await ticketsResult.value.json()
          if (!cancelled) {
            if (ticketsResult.value.ok) {
              setTickets(Array.isArray(data.tickets) ? data.tickets : [])
            } else {
              setTicketsError(
                data.message || 'Failed to load maintenance tickets.'
              )
            }
          }
        } catch {
          if (!cancelled) {
            setTicketsError('Failed to load maintenance tickets.')
          }
        }
      } else if (!cancelled) {
        setTicketsError(
          'Unable to load maintenance tickets. Please check your connection and try again.'
        )
      }

      if (profileResult.status === 'fulfilled' && profileResult.value.ok) {
        try {
          const data = await profileResult.value.json()
          if (!cancelled && data.profile) {
            setProfile(data.profile)
            setAvatarFailed(false)
          }
        } catch {
          // Falls back to stored user object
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
        setLoadingTickets(false)
      }
    }

    loadInitialData()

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
        setSelectedTicket(null)
        if (!submitting) {
          setReportModalOpen(false)
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [submitting])

  const openReportModal = () => {
    setSubmitError('')
    setReportModalOpen(true)
  }

  const closeReportModal = () => {
    if (submitting) return
    setReportModalOpen(false)
    setFormData(INITIAL_FORM_DATA)
    setSubmitError('')
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setSubmitError('')

    setFormData((previous) => ({
      ...previous,
      [name]: value,
      ...(name === 'resource_id' && value !== 'other'
        ? { location_description: '' }
        : {})
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitError('')

    if (!formData.issue_category.trim() || !formData.description.trim()) {
      setSubmitError('Issue category and description are required.')
      return
    }

    if (
      formData.resource_id === 'other' &&
      !formData.location_description.trim()
    ) {
      setSubmitError(
        'Please enter the specific location for the unlisted resource.'
      )
      return
    }

    setSubmitting(true)

    try {
      const response = await fetch(`${API_BASE_URL}/api/maintenance`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          resource_id:
            formData.resource_id && formData.resource_id !== 'other'
              ? formData.resource_id
              : null,
          location_description:
            formData.resource_id === 'other'
              ? formData.location_description.trim()
              : null,
          issue_category: formData.issue_category.trim(),
          description: formData.description.trim(),
          priority: formData.priority
        })
      })

      if (response.status === 401) {
        clearAuthAndRedirect()
        return
      }

      const data = await response.json()

      if (!response.ok) {
        setSubmitError(data.message || 'Failed to create maintenance ticket.')
        return
      }

      setReportModalOpen(false)
      setFormData(INITIAL_FORM_DATA)
      setSubmitSuccess(
        `Maintenance ticket submitted successfully. Ticket ID: MNT-${data.ticket_id}`
      )

      await fetchMyTickets()
    } catch {
      setSubmitError(
        'Unable to connect to the server. Please check your connection and try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleViewDetails = async (ticket) => {
    setSelectedTicket(ticket)
    setLoadingDetails(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/maintenance/${ticket.ticket_id}`,
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      )

      if (response.status === 401) {
        clearAuthAndRedirect()
        return
      }

      if (!response.ok) return

      const data = await response.json()
      if (data.ticket) {
        setSelectedTicket(data.ticket)
      }
    } catch {
      // Keep already-loaded ticket data in the modal if detail refresh fails
    } finally {
      setLoadingDetails(false)
    }
  }

  const handleClearFilters = () => {
    setSearchQuery('')
    setStatusFilter('all')
    setPriorityFilter('all')
    setCategoryFilter('all')
  }

  const handleThemeToggle = () => {
    setTheme((current) => (current === 'light' ? 'dark' : 'light'))
  }

  const handleLogout = () => {
    clearAuthAndRedirect()
  }

  const summaryCounts = useMemo(
    () => ({
      total: tickets.length,
      pending: tickets.filter(
        (ticket) =>
          ticket.status === 'reported' || ticket.status === 'assigned'
      ).length,
      inProgress: tickets.filter(
        (ticket) => ticket.status === 'in_progress'
      ).length,
      resolved: tickets.filter(
        (ticket) => ticket.status === 'resolved'
      ).length
    }),
    [tickets]
  )

  const categoryOptions = useMemo(() => {
    const existing = tickets
      .map((ticket) => ticket.issue_category)
      .filter(Boolean)
    return Array.from(new Set([...ISSUE_CATEGORIES, ...existing])).sort()
  }, [tickets])

  const filteredTickets = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return tickets.filter((ticket) => {
      const idText = `mnt-${ticket.ticket_id}`.toLowerCase()
      const locationText = `${ticket.location_description || ''} ${
        ticket.resource_name || ''
      } ${ticket.room_number || ''} ${ticket.location || ''}`.toLowerCase()
      const categoryText = String(ticket.issue_category || '').toLowerCase()
      const descText = String(ticket.description || '').toLowerCase()

      const matchesSearch =
        !query ||
        idText.includes(query) ||
        String(ticket.ticket_id).includes(query) ||
        locationText.includes(query) ||
        categoryText.includes(query) ||
        descText.includes(query)

      const matchesStatus =
        statusFilter === 'all' || ticket.status === statusFilter

      const matchesPriority =
        priorityFilter === 'all' || ticket.priority === priorityFilter

      const matchesCategory =
        categoryFilter === 'all' || ticket.issue_category === categoryFilter

      return (
        matchesSearch && matchesStatus && matchesPriority && matchesCategory
      )
    })
  }, [tickets, searchQuery, statusFilter, priorityFilter, categoryFilter])

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    categoryFilter !== 'all'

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

  const activeProgressIndex = selectedTicket
    ? getProgressIndex(selectedTicket.status)
    : 0

  return (
    <div className="sr-layout">
      {/* Mobile Sidebar Backdrop */}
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
                <span className="sr-topbar-section">Maintenance</span>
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
                title={
                  theme === 'light'
                    ? 'Switch to dark mode'
                    : 'Switch to light mode'
                }
                className="sr-icon-btn"
                onClick={handleThemeToggle}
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
                  aria-controls="mt-profile-dropdown"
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
                    id="mt-profile-dropdown"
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

        {/* Main Content */}
        <main className="sr-main">
          {submitSuccess && (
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
                <span>{submitSuccess}</span>
              </div>

              <button
                type="button"
                aria-label="Dismiss success message"
                className="sr-alert-close"
                onClick={() => setSubmitSuccess('')}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          )}

          {/* Page Header */}
          <section className="sr-page-header">
            <div>
              <h1>Maintenance</h1>
              <p>
                Report issues with campus rooms, facilities, or equipment and
                track repair progress in real time.
              </p>
            </div>

            <button
              type="button"
              className="sr-btn sr-btn--primary sr-new-request-btn"
              onClick={openReportModal}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                add
              </span>
              <span>Report Maintenance</span>
            </button>
          </section>

          {/* Summary Cards */}
          <section
            aria-label="Maintenance ticket summary"
            className="sr-summary-grid"
          >
            <article className="sr-summary-card">
              <div className="sr-summary-top">
                <span className="sr-summary-label">Total Tickets</span>
                <span className="sr-summary-icon sr-summary-icon--accent">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    build
                  </span>
                </span>
              </div>

              <div className="sr-summary-bottom">
                <strong className="sr-summary-value">
                  {loadingTickets ? '—' : summaryCounts.total}
                </strong>
                <span className="sr-summary-meta">All reported</span>
              </div>
            </article>

            <article className="sr-summary-card">
              <div className="sr-summary-top">
                <span className="sr-summary-label">Pending</span>
                <span className="sr-summary-icon sr-summary-icon--warning">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    hourglass_top
                  </span>
                </span>
              </div>

              <div className="sr-summary-bottom">
                <strong className="sr-summary-value">
                  {loadingTickets ? '—' : summaryCounts.pending}
                </strong>
                <span className="sr-status-badge sr-status-badge--pending">
                  Reported / Assigned
                </span>
              </div>
            </article>

            <article className="sr-summary-card">
              <div className="sr-summary-top">
                <span className="sr-summary-label">In Progress</span>
                <span className="sr-summary-icon sr-summary-icon--accent">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    sync
                  </span>
                </span>
              </div>

              <div className="sr-summary-bottom">
                <strong className="sr-summary-value">
                  {loadingTickets ? '—' : summaryCounts.inProgress}
                </strong>
                <span className="sr-status-badge sr-status-badge--progress">
                  Under repair
                </span>
              </div>
            </article>

            <article className="sr-summary-card">
              <div className="sr-summary-top">
                <span className="sr-summary-label">Resolved</span>
                <span className="sr-summary-icon sr-summary-icon--success">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    check_circle
                  </span>
                </span>
              </div>

              <div className="sr-summary-bottom">
                <strong className="sr-summary-value">
                  {loadingTickets ? '—' : summaryCounts.resolved}
                </strong>
                <span className="sr-status-badge sr-status-badge--resolved">
                  Completed
                </span>
              </div>
            </article>
          </section>

          {/* Tickets List Card */}
          <section
            aria-labelledby="mt-list-heading"
            className="sr-card sr-card--flush"
          >
            <div className="sr-list-header">
              <div className="sr-list-title-row">
                <h2 id="mt-list-heading">My Maintenance Tickets</h2>
                <span className="sr-count-label">
                  {loadingTickets
                    ? 'Loading...'
                    : `Showing ${filteredTickets.length} ${
                        filteredTickets.length === 1 ? 'ticket' : 'tickets'
                      }`}
                </span>
              </div>

              {/* Search & Filter Bar */}
              <div className="sr-filter-bar">
                <div className="sr-search-wrap">
                  <span
                    className="material-symbols-outlined sr-search-icon"
                    aria-hidden="true"
                  >
                    search
                  </span>

                  <input
                    type="search"
                    aria-label="Search maintenance tickets"
                    placeholder="Search by ID, location, category, or issue..."
                    className="sr-filter-input"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                  />
                </div>

                <select
                  aria-label="Filter by status"
                  className="sr-filter-select"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="reported">Reported</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="rejected">Rejected</option>
                </select>

                <select
                  aria-label="Filter by priority"
                  className="sr-filter-select"
                  value={priorityFilter}
                  onChange={(event) => setPriorityFilter(event.target.value)}
                >
                  <option value="all">All Priorities</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>

                <select
                  aria-label="Filter by issue category"
                  className="sr-filter-select sr-filter-select--dept"
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                >
                  <option value="all">All Categories</option>
                  {categoryOptions.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingTickets ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    hourglass_top
                  </span>
                </span>
                <h3>Loading tickets...</h3>
                <p>
                  Please wait while we fetch your maintenance tickets.
                </p>
              </div>
            ) : ticketsError ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--danger">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    error
                  </span>
                </span>
                <h3>Failed to load tickets</h3>
                <p>{ticketsError}</p>
                <button
                  type="button"
                  className="sr-btn sr-btn--primary"
                  onClick={fetchMyTickets}
                >
                  Try Again
                </button>
              </div>
            ) : tickets.length === 0 ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    handyman
                  </span>
                </span>
                <h3>No Maintenance Tickets Yet</h3>
                <p>
                  Spotted a broken projector, AC issue, or electrical fault on
                  campus? Report it here and track its status.
                </p>
                <button
                  type="button"
                  className="sr-btn sr-btn--primary"
                  onClick={openReportModal}
                >
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    add
                  </span>
                  <span>Report Maintenance</span>
                </button>
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    search_off
                  </span>
                </span>
                <h3>No matching tickets</h3>
                <p>Try adjusting your search or filter criteria.</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="sr-btn sr-btn--secondary"
                    onClick={handleClearFilters}
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Desktop / Tablet Table */}
                <div className="sr-table-wrap">
                  <table className="sr-table">
                    <thead>
                      <tr>
                        <th>Ticket ID</th>
                        <th>Resource / Location</th>
                        <th>Issue Category</th>
                        <th>Description</th>
                        <th>Priority</th>
                        <th>Status</th>
                        <th>Reported Date</th>
                        <th className="sr-th-right">Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredTickets.map((ticket) => {
                        const locationInfo = getLocationDisplay(ticket)
                        return (
                          <tr key={ticket.ticket_id}>
                            <td className="sr-cell-id">
                              MNT-{ticket.ticket_id}
                            </td>

                            <td>
                              <div className="mt-cell-location">
                                <span className="mt-cell-location-main">
                                  {locationInfo.main}
                                </span>
                                {locationInfo.sub && (
                                  <span className="mt-cell-location-sub">
                                    {locationInfo.sub}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="sr-cell-subject">
                              {ticket.issue_category}
                            </td>

                            <td>
                              <div className="mt-cell-desc">
                                {ticket.description}
                              </div>
                            </td>

                            <td>
                              <span
                                className={`sr-priority sr-priority--${getPriorityVariant(
                                  ticket.priority
                                )}`}
                              >
                                {formatLabel(ticket.priority)}
                              </span>
                            </td>

                            <td>
                              <span
                                className={`sr-status-badge sr-status-badge--${getStatusVariant(
                                  ticket.status
                                )}`}
                              >
                                {formatLabel(ticket.status)}
                              </span>
                            </td>

                            <td className="sr-cell-date">
                              {formatDate(ticket.created_at)}
                            </td>

                            <td className="sr-td-right">
                              <button
                                type="button"
                                className="sr-link-btn"
                                onClick={() => handleViewDetails(ticket)}
                              >
                                View Details
                              </button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card List */}
                <div className="sr-mobile-list">
                  {filteredTickets.map((ticket) => {
                    const locationInfo = getLocationDisplay(ticket)
                    return (
                      <article
                        key={ticket.ticket_id}
                        className="sr-mobile-item"
                      >
                        <div className="sr-mobile-item-top">
                          <span className="sr-cell-id">
                            MNT-{ticket.ticket_id}
                          </span>

                          <span
                            className={`sr-status-badge sr-status-badge--${getStatusVariant(
                              ticket.status
                            )}`}
                          >
                            {formatLabel(ticket.status)}
                          </span>
                        </div>

                        <h3>{ticket.issue_category}</h3>

                        <p className="mt-mobile-desc">{ticket.description}</p>

                        <div className="mt-mobile-location">
                          <span
                            className="material-symbols-outlined"
                            aria-hidden="true"
                          >
                            location_on
                          </span>
                          <span>
                            {locationInfo.main}
                            {locationInfo.sub ? ` (${locationInfo.sub})` : ''}
                          </span>
                        </div>

                        <div className="sr-mobile-meta">
                          <span
                            className={`sr-priority sr-priority--${getPriorityVariant(
                              ticket.priority
                            )}`}
                          >
                            {formatLabel(ticket.priority)} priority
                          </span>
                        </div>

                        <div className="sr-mobile-item-bottom">
                          <span className="sr-cell-date">
                            {formatDate(ticket.created_at)}
                          </span>

                          <button
                            type="button"
                            className="sr-link-btn"
                            onClick={() => handleViewDetails(ticket)}
                          >
                            View Details
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              </>
            )}
          </section>
        </main>
      </div>

      {/* Report Maintenance Modal */}
      {reportModalOpen && (
        <div
          className="sr-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mt-report-modal-title"
          onClick={closeReportModal}
        >
          <div
            className="sr-modal sr-modal--form"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sr-modal-header">
              <h2 id="mt-report-modal-title">Report Maintenance Issue</h2>

              <button
                type="button"
                aria-label="Close modal"
                className="sr-modal-close"
                onClick={closeReportModal}
                disabled={submitting}
              >
                <span
                  className="material-symbols-outlined"
                  aria-hidden="true"
                >
                  close
                </span>
              </button>
            </div>

            <form className="sr-modal-form" onSubmit={handleSubmit}>
              <div className="sr-modal-body">
                {submitError && (
                  <div className="sr-alert sr-alert--danger" role="alert">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      error
                    </span>
                    <span>{submitError}</span>
                  </div>
                )}

                {resourcesError && (
                  <div className="sr-alert sr-alert--danger" role="alert">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      error
                    </span>
                    <span>{resourcesError}</span>
                  </div>
                )}

                {/* Resource / Facility */}
                <div className="sr-field">
                  <label htmlFor="mt-resource">Resource / Facility</label>

                  <select
                    id="mt-resource"
                    name="resource_id"
                    value={formData.resource_id}
                    onChange={handleChange}
                    disabled={loadingResources || submitting}
                  >
                    <option value="">
                      {loadingResources
                        ? 'Loading campus resources...'
                        : 'Select a campus resource (optional)'}
                    </option>

                    {resources.map((resource) => (
                      <option
                        key={resource.resource_id}
                        value={resource.resource_id}
                      >
                        {resource.resource_name}
                        {resource.room_number
                          ? ` — Room ${resource.room_number}`
                          : ''}
                        {resource.location ? ` (${resource.location})` : ''}
                      </option>
                    ))}

                    <option value="other">Other / Not Listed</option>
                  </select>

                  <span className="sr-field-hint">
                    Choose a registered room or facility, or select &quot;Other
                    / Not Listed&quot; to enter a custom location.
                  </span>
                </div>

                {/* Custom Location Description (only when Other / Not Listed) */}
                {formData.resource_id === 'other' && (
                  <div className="sr-field">
                    <label htmlFor="mt-location-description">
                      Specific Location{' '}
                      <span className="sr-required" aria-hidden="true">
                        *
                      </span>
                    </label>

                    <input
                      id="mt-location-description"
                      name="location_description"
                      type="text"
                      placeholder="e.g. Science Block, 2nd Floor Corridor near Room 204"
                      value={formData.location_description}
                      onChange={handleChange}
                      disabled={submitting}
                      required
                    />

                    <span className="sr-field-hint">
                      Provide the building, floor, or landmark so the
                      maintenance team can locate the issue quickly.
                    </span>
                  </div>
                )}

                {/* Issue Category */}
                <div className="sr-field">
                  <label htmlFor="mt-category">
                    Issue Category{' '}
                    <span className="sr-required" aria-hidden="true">
                      *
                    </span>
                  </label>

                  <select
                    id="mt-category"
                    name="issue_category"
                    value={formData.issue_category}
                    onChange={handleChange}
                    disabled={submitting}
                    required
                  >
                    <option value="" disabled>
                      Select issue category
                    </option>
                    {ISSUE_CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Priority */}
                <div className="sr-field">
                  <label htmlFor="mt-priority">Priority</label>

                  <select
                    id="mt-priority"
                    name="priority"
                    value={formData.priority}
                    onChange={handleChange}
                    disabled={submitting}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                {/* Description */}
                <div className="sr-field">
                  <label htmlFor="mt-description">
                    Description{' '}
                    <span className="sr-required" aria-hidden="true">
                      *
                    </span>
                  </label>

                  <textarea
                    id="mt-description"
                    name="description"
                    rows={4}
                    placeholder="e.g. The ceiling projector in Computer Lab 2 flickers every few minutes and loses HDMI signal during lectures."
                    value={formData.description}
                    onChange={handleChange}
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div className="sr-modal-footer sr-modal-footer--actions">
                <button
                  type="button"
                  className="sr-btn sr-btn--secondary"
                  onClick={closeReportModal}
                  disabled={submitting}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="sr-btn sr-btn--primary"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting...' : 'Submit Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Details Modal */}
      {selectedTicket && (
        <div
          className="sr-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mt-details-title"
          onClick={() => setSelectedTicket(null)}
        >
          <div
            className="sr-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sr-modal-header">
              <div className="sr-modal-title-group">
                <span className="sr-cell-id">
                  MNT-{selectedTicket.ticket_id}
                </span>

                <span
                  className={`sr-status-badge sr-status-badge--${getStatusVariant(
                    selectedTicket.status
                  )}`}
                >
                  {formatLabel(selectedTicket.status)}
                </span>
              </div>

              <button
                type="button"
                aria-label="Close ticket details"
                className="sr-modal-close"
                onClick={() => setSelectedTicket(null)}
              >
                <span
                  className="material-symbols-outlined"
                  aria-hidden="true"
                >
                  close
                </span>
              </button>
            </div>

            <div className="sr-modal-body">
              <h3 id="mt-details-title">{selectedTicket.issue_category}</h3>

              <p className="sr-modal-description">
                {selectedTicket.description}
              </p>

              {/* Progress Tracker */}
              <div className="mt-section-block">
                <span className="mt-section-label">Ticket Progress</span>

                {selectedTicket.status === 'rejected' ? (
                  <div className="mt-rejected-notice" role="status">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      cancel
                    </span>
                    <span>
                      This maintenance ticket was rejected. Check the resolution
                      notes or update history below for details.
                    </span>
                  </div>
                ) : (
                  <div className="mt-progress" aria-label="Status progress">
                    {PROGRESS_STEPS.map((step, index) => {
                      const isDone =
                        selectedTicket.status === 'resolved' ||
                        index < activeProgressIndex
                      const isCurrent =
                        selectedTicket.status !== 'resolved' &&
                        index === activeProgressIndex

                      return (
                        <div
                          key={step.key}
                          className={`mt-progress-step${
                            isDone ? ' mt-progress-step--done' : ''
                          }${isCurrent ? ' mt-progress-step--current' : ''}`}
                        >
                          <span className="mt-progress-dot" aria-hidden="true">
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

              {/* Ticket Metadata */}
              <div className="sr-details-grid">
                <div className="sr-detail-item">
                  <span className="sr-detail-label">Resource / Location</span>
                  <span className="sr-detail-value">
                    {getLocationDisplay(selectedTicket).main}
                  </span>
                </div>

                {selectedTicket.room_number && (
                  <div className="sr-detail-item">
                    <span className="sr-detail-label">Room Number</span>
                    <span className="sr-detail-value">
                      {selectedTicket.room_number}
                    </span>
                  </div>
                )}

                {selectedTicket.resource_type && (
                  <div className="sr-detail-item">
                    <span className="sr-detail-label">Resource Type</span>
                    <span className="sr-detail-value">
                      {formatLabel(selectedTicket.resource_type)}
                    </span>
                  </div>
                )}

                {selectedTicket.location && (
                  <div className="sr-detail-item">
                    <span className="sr-detail-label">Campus Location</span>
                    <span className="sr-detail-value">
                      {selectedTicket.location}
                    </span>
                  </div>
                )}

                <div className="sr-detail-item">
                  <span className="sr-detail-label">Priority</span>
                  <span
                    className={`sr-priority sr-priority--${getPriorityVariant(
                      selectedTicket.priority
                    )}`}
                  >
                    {formatLabel(selectedTicket.priority)}
                  </span>
                </div>

                <div className="sr-detail-item">
                  <span className="sr-detail-label">Status</span>
                  <span className="sr-detail-value">
                    {formatLabel(selectedTicket.status)}
                  </span>
                </div>

                {selectedTicket.created_at && (
                  <div className="sr-detail-item">
                    <span className="sr-detail-label">Reported On</span>
                    <span className="sr-detail-value">
                      {formatDateTime(selectedTicket.created_at)}
                    </span>
                  </div>
                )}

                {selectedTicket.updated_at && (
                  <div className="sr-detail-item">
                    <span className="sr-detail-label">Last Updated</span>
                    <span className="sr-detail-value">
                      {formatDateTime(selectedTicket.updated_at)}
                    </span>
                  </div>
                )}

                {selectedTicket.resolved_at && (
                  <div className="sr-detail-item sr-detail-item--full">
                    <span className="sr-detail-label">Resolved On</span>
                    <span className="sr-detail-value">
                      {formatDateTime(selectedTicket.resolved_at)}
                    </span>
                  </div>
                )}
              </div>

              {/* Resolution Notes */}
              {selectedTicket.resolution_notes && (
                <div className="mt-section-block">
                  <span className="mt-section-label">Resolution Notes</span>
                  <div className="mt-resolution-box">
                    {selectedTicket.resolution_notes}
                  </div>
                </div>
              )}

              {/* Update History */}
              <div className="mt-section-block">
                <span className="mt-section-label">
                  Update History{loadingDetails ? ' (refreshing...)' : ''}
                </span>

                {selectedTicket.updates && selectedTicket.updates.length > 0 ? (
                  <div className="mt-timeline">
                    {selectedTicket.updates.map((update) => (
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
              </div>
            </div>

            <div className="sr-modal-footer sr-modal-footer--actions">
              <Link
                to={`/maintenance/${selectedTicket.ticket_id}`}
                className="sr-btn sr-btn--secondary mt-modal-link"
              >
                Open Full Page
              </Link>

              <button
                type="button"
                className="sr-btn sr-btn--primary"
                onClick={() => setSelectedTicket(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Maintenance
