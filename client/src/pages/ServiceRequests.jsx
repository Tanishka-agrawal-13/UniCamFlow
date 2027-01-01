
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import '../App.css'

const API_BASE_URL = 'https://unicamflow.onrender.com'

const INITIAL_FORM_DATA = {
  department: '',
  category: '',
  subject: '',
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
  return (
    parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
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
    case 'assigned':
    case 'submitted':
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

function sortOtherLast(items, labelKey) {
  return [
    ...items.filter((item) => item[labelKey] !== 'Other / Not Listed'),
    ...items.filter((item) => item[labelKey] === 'Other / Not Listed')
  ]
}

function ServiceRequests() {
  const navigate = useNavigate()

  const [{ token, user }] = useState(readStoredAuth)
  const [profile, setProfile] = useState(null)
  const [avatarFailed, setAvatarFailed] = useState(false)

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const profileMenuRef = useRef(null)

  const [departments, setDepartments] = useState([])
  const [loadingDepartments, setLoadingDepartments] = useState(false)
  const [departmentsError, setDepartmentsError] = useState('')

  const [categories, setCategories] = useState([])
  const [loadingCategories, setLoadingCategories] = useState(false)
  const [categoriesError, setCategoriesError] = useState('')

  const [requests, setRequests] = useState([])
  const [loadingRequests, setLoadingRequests] = useState(true)
  const [requestsError, setRequestsError] = useState('')

  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [formData, setFormData] = useState(INITIAL_FORM_DATA)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState('')

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [departmentFilter, setDepartmentFilter] = useState('all')

  const [selectedRequest, setSelectedRequest] = useState(null)

  const clearAuthAndRedirect = useCallback(() => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')
    navigate('/login')
  }, [navigate])

  const fetchMyRequests = useCallback(async () => {
    if (!token) return

    setLoadingRequests(true)
    setRequestsError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/service-requests/my`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      if (response.status === 401) {
        clearAuthAndRedirect()
        return
      }

      const data = await response.json()

      if (!response.ok) {
        setRequestsError(
          data.message || 'Failed to load service requests.'
        )
        return
      }

      setRequests(Array.isArray(data.requests) ? data.requests : [])
    } catch {
      setRequestsError(
        'Unable to load service requests. Please check your connection and try again.'
      )
    } finally {
      setLoadingRequests(false)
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
      setLoadingDepartments(true)
      setDepartmentsError('')
      setRequestsError('')

      const [deptResult, profileResult, requestsResult] =
        await Promise.allSettled([
          fetch(`${API_BASE_URL}/api/service-requests/departments`, {
            headers
          }),
          fetch(`${API_BASE_URL}/api/profile`, { headers }),
          fetch(`${API_BASE_URL}/api/service-requests/my`, { headers })
        ])

      if (cancelled) return

      if (
        (deptResult.status === 'fulfilled' &&
          deptResult.value.status === 401) ||
        (profileResult.status === 'fulfilled' &&
          profileResult.value.status === 401) ||
        (requestsResult.status === 'fulfilled' &&
          requestsResult.value.status === 401)
      ) {
        clearAuthAndRedirect()
        return
      }

      if (deptResult.status === 'fulfilled') {
        try {
          const data = await deptResult.value.json()

          if (!cancelled) {
            if (deptResult.value.ok) {
              setDepartments(
                Array.isArray(data.departments) ? data.departments : []
              )
            } else {
              setDepartmentsError(
                data.message || 'Failed to load departments.'
              )
            }
          }
        } catch {
          if (!cancelled) {
            setDepartmentsError('Failed to load departments.')
          }
        }
      } else if (!cancelled) {
        setDepartmentsError('Unable to load departments. Please try again.')
      }

      if (!cancelled) {
        setLoadingDepartments(false)
      }

      if (
        profileResult.status === 'fulfilled' &&
        profileResult.value.ok
      ) {
        try {
          const data = await profileResult.value.json()

          if (!cancelled && data.profile) {
            setProfile(data.profile)
            setAvatarFailed(false)
          }
        } catch {
          // Falls back to stored user information.
        }
      }

      if (requestsResult.status === 'fulfilled') {
        try {
          const data = await requestsResult.value.json()

          if (!cancelled) {
            if (requestsResult.value.ok) {
              setRequests(
                Array.isArray(data.requests) ? data.requests : []
              )
            } else {
              setRequestsError(
                data.message || 'Failed to load service requests.'
              )
            }
          }
        } catch {
          if (!cancelled) {
            setRequestsError('Failed to load service requests.')
          }
        }
      } else if (!cancelled) {
        setRequestsError(
          'Unable to load service requests. Please check your connection and try again.'
        )
      }

      if (!cancelled) {
        setLoadingRequests(false)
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
        setSelectedRequest(null)
        setCreateModalOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const openCreateModal = () => {
    setSubmitError('')
    setCreateModalOpen(true)
  }

  const closeCreateModal = () => {
    if (submitting) return

    setCreateModalOpen(false)
    setFormData(INITIAL_FORM_DATA)
    setCategories([])
    setCategoriesError('')
    setSubmitError('')
  }

  const handleChange = async (e) => {
    const { name, value } = e.target

    setSubmitError('')

    if (name === 'department') {
      setFormData((current) => ({
        ...current,
        department: value,
        category: ''
      }))

      setCategories([])
      setCategoriesError('')

      if (!value) return

      try {
        setLoadingCategories(true)

        const response = await fetch(
          `${API_BASE_URL}/api/service-requests/categories?department_id=${encodeURIComponent(value)}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )

        if (response.status === 401) {
          clearAuthAndRedirect()
          return
        }

        const data = await response.json()

        if (!response.ok) {
          setCategoriesError(
            data.message || 'Failed to load service categories.'
          )
          return
        }

        const categoryList = Array.isArray(data.categories)
          ? data.categories
          : []

        setCategories(sortOtherLast(categoryList, 'category_name'))
      } catch {
        setCategoriesError('Unable to load service categories.')
      } finally {
        setLoadingCategories(false)
      }

      return
    }

    setFormData((current) => ({
      ...current,
      [name]: value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')

    if (
      !formData.department ||
      !formData.category ||
      !formData.subject.trim() ||
      !formData.description.trim()
    ) {
      setSubmitError('All required fields must be provided.')
      return
    }

    setSubmitting(true)

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/service-requests`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            department_id: formData.department,
            category_id: formData.category,
            subject: formData.subject.trim(),
            description: formData.description.trim(),
            priority: formData.priority
          })
        }
      )

      if (response.status === 401) {
        clearAuthAndRedirect()
        return
      }

      const data = await response.json()

      if (!response.ok) {
        setSubmitError(
          data.message || 'Failed to submit service request.'
        )
        return
      }

      setCreateModalOpen(false)
      setFormData(INITIAL_FORM_DATA)
      setCategories([])
      setCategoriesError('')

      setSubmitSuccess(
        `Service request submitted successfully. Request ID: UCF-${data.request_id}`
      )

      await fetchMyRequests()
    } catch {
      setSubmitError(
        'Unable to connect to the server. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const handleClearFilters = () => {
    setSearchQuery('')
    setStatusFilter('all')
    setPriorityFilter('all')
    setDepartmentFilter('all')
  }

  const handleLogout = () => {
    clearAuthAndRedirect()
  }

  const selectedDepartment = useMemo(
    () =>
      departments.find(
        (dept) =>
          String(dept.department_id) === String(formData.department)
      ) || null,
    [departments, formData.department]
  )

  const selectedCategory = useMemo(
    () =>
      categories.find(
        (cat) =>
          String(cat.category_id) === String(formData.category)
      ) || null,
    [categories, formData.category]
  )

  const summaryCounts = useMemo(
    () => ({
      total: requests.length,
      pending: requests.filter(
        (req) =>
          req.status === 'submitted' || req.status === 'assigned'
      ).length,
      inProgress: requests.filter(
        (req) => req.status === 'in_progress'
      ).length,
      resolved: requests.filter(
        (req) => req.status === 'resolved'
      ).length
    }),
    [requests]
  )

  const filteredRequests = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return requests.filter((request) => {
      const idText = `ucf-${request.request_id}`.toLowerCase()
      const subjectText = String(request.subject || '').toLowerCase()

      const matchesSearch =
        !query ||
        idText.includes(query) ||
        String(request.request_id).includes(query) ||
        subjectText.includes(query)

      const matchesStatus =
        statusFilter === 'all' || request.status === statusFilter

      const matchesPriority =
        priorityFilter === 'all' ||
        request.priority === priorityFilter

      const matchesDepartment =
        departmentFilter === 'all' ||
        request.department_name === departmentFilter

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesDepartment
      )
    })
  }, [
    requests,
    searchQuery,
    statusFilter,
    priorityFilter,
    departmentFilter
  ])

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    departmentFilter !== 'all'

  if (!user) {
    return null
  }

  const displayName = profile?.name || user.name || 'Student'
  const studentId =
    profile?.student_id || user.student_id || 'Not assigned'

  const initials = getInitials(displayName)

  const avatarUrl =
    profile?.profile_image && !avatarFailed
      ? `${API_BASE_URL}/uploads/profile/${profile.profile_image}`
      : null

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
              aria-current="page"
              className="sr-nav-link sr-nav-link--active"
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
                <span className="sr-topbar-section">
                  Service Requests
                </span>
                <span className="sr-topbar-user">
                  Welcome, {displayName}
                </span>
              </div>
            </div>

            {/* Topbar Right */}
            <div className="sr-topbar-right">
              <button
                type="button"
                aria-label="View notifications"
                className="sr-icon-btn"
                onClick={() => navigate('/notifications')}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  notifications
                </span>
              </button>

              {/* Profile Dropdown */}
              <div className="sr-profile-menu" ref={profileMenuRef}>
                <button
                  type="button"
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="true"
                  aria-controls="sr-profile-dropdown"
                  className="sr-profile-trigger"
                  onClick={() =>
                    setProfileMenuOpen((open) => !open)
                  }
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

                  <span className="sr-profile-name">
                    {displayName}
                  </span>

                  <span
                    className="material-symbols-outlined sr-chevron"
                    aria-hidden="true"
                  >
                    expand_more
                  </span>
                </button>

                {profileMenuOpen && (
                  <div
                    id="sr-profile-dropdown"
                    role="menu"
                    className="sr-dropdown"
                  >
                    <div className="sr-dropdown-header">
                      <p className="sr-dropdown-name">
                        {displayName}
                      </p>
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
              <h1>Service Requests</h1>
              <p>
                Submit and track your university service requests in one place.
              </p>
            </div>

            <button
              type="button"
              className="sr-btn sr-btn--primary sr-new-request-btn"
              onClick={openCreateModal}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                add
              </span>
              <span>New Request</span>
            </button>
          </section>

          {/* Summary Cards */}
          <section
            aria-label="Service request summary"
            className="sr-summary-grid"
          >
            <article className="sr-summary-card">
              <div className="sr-summary-top">
                <span className="sr-summary-label">Total Requests</span>
                <span className="sr-summary-icon sr-summary-icon--accent">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    assignment
                  </span>
                </span>
              </div>

              <div className="sr-summary-bottom">
                <strong className="sr-summary-value">
                  {loadingRequests ? '—' : summaryCounts.total}
                </strong>
                <span className="sr-summary-meta">All time</span>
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
                  {loadingRequests ? '—' : summaryCounts.pending}
                </strong>
                <span className="sr-status-badge sr-status-badge--pending">
                  Awaiting review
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
                  {loadingRequests ? '—' : summaryCounts.inProgress}
                </strong>
                <span className="sr-status-badge sr-status-badge--progress">
                  Active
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
                  {loadingRequests ? '—' : summaryCounts.resolved}
                </strong>
                <span className="sr-status-badge sr-status-badge--resolved">
                  Completed
                </span>
              </div>
            </article>
          </section>

          {/* My Service Requests */}
          <section
            aria-labelledby="sr-list-heading"
            className="sr-card sr-card--flush"
          >
            <div className="sr-list-header">
              <div className="sr-list-title-row">
                <h2 id="sr-list-heading">My Requests</h2>
                <span className="sr-count-label">
                  {loadingRequests
                    ? 'Loading...'
                    : `Showing ${filteredRequests.length} ${
                        filteredRequests.length === 1
                          ? 'request'
                          : 'requests'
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
                    aria-label="Search by request subject or ID"
                    placeholder="Search by subject or ID..."
                    className="sr-filter-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <select
                  aria-label="Filter by status"
                  className="sr-filter-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="submitted">Submitted</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>

                <select
                  aria-label="Filter by priority"
                  className="sr-filter-select"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                >
                  <option value="all">All Priorities</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>

                <select
                  aria-label="Filter by department"
                  className="sr-filter-select sr-filter-select--dept"
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                >
                  <option value="all">All Departments</option>

                  {departments.map((department) => (
                    <option
                      key={department.department_id}
                      value={department.department_name}
                    >
                      {department.department_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingRequests ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    hourglass_top
                  </span>
                </span>

                <h3>Loading requests...</h3>
                <p>Please wait while we fetch your service requests.</p>
              </div>
            ) : requestsError ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--danger">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    error
                  </span>
                </span>

                <h3>Failed to load requests</h3>
                <p>{requestsError}</p>

                <button
                  type="button"
                  className="sr-btn sr-btn--primary"
                  onClick={fetchMyRequests}
                >
                  Try Again
                </button>
              </div>
            ) : requests.length === 0 ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    inbox
                  </span>
                </span>

                <h3>No Service Requests Yet</h3>
                <p>You haven&apos;t submitted any service requests.</p>

                <button
                  type="button"
                  className="sr-btn sr-btn--primary"
                  onClick={openCreateModal}
                >
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    add
                  </span>
                  <span>New Request</span>
                </button>
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    search_off
                  </span>
                </span>

                <h3>No matching requests</h3>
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
                        <th>Request ID</th>
                        <th>Subject</th>
                        <th>Department</th>
                        <th>Category</th>
                        <th>Priority</th>
                        <th>Status</th>
                        <th>Submitted Date</th>
                        <th className="sr-th-right">Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredRequests.map((request) => (
                        <tr key={request.request_id}>
                          <td className="sr-cell-id">
                            UCF-{request.request_id}
                          </td>

                          <td className="sr-cell-subject">
                            {request.subject}
                          </td>

                          <td className="sr-cell-muted">
                            {request.department_name}
                          </td>

                          <td className="sr-cell-muted">
                            {request.category_name}
                          </td>

                          <td>
                            <span
                              className={`sr-priority sr-priority--${getPriorityVariant(
                                request.priority
                              )}`}
                            >
                              {formatLabel(request.priority)}
                            </span>
                          </td>

                          <td>
                            <span
                              className={`sr-status-badge sr-status-badge--${getStatusVariant(
                                request.status
                              )}`}
                            >
                              {formatLabel(request.status)}
                            </span>
                          </td>

                          <td className="sr-cell-date">
                            {formatDate(request.created_at)}
                          </td>

                          <td className="sr-td-right">
                            <button
                              type="button"
                              className="sr-link-btn"
                              onClick={() => setSelectedRequest(request)}
                            >
                              View Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card List */}
                <div className="sr-mobile-list">
                  {filteredRequests.map((request) => (
                    <article
                      key={request.request_id}
                      className="sr-mobile-item"
                    >
                      <div className="sr-mobile-item-top">
                        <span className="sr-cell-id">
                          UCF-{request.request_id}
                        </span>

                        <span
                          className={`sr-status-badge sr-status-badge--${getStatusVariant(
                            request.status
                          )}`}
                        >
                          {formatLabel(request.status)}
                        </span>
                      </div>

                      <h3>{request.subject}</h3>

                      <div className="sr-mobile-meta">
                        <span>{request.department_name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{request.category_name}</span>
                        <span aria-hidden="true">·</span>

                        <span
                          className={`sr-priority sr-priority--${getPriorityVariant(
                            request.priority
                          )}`}
                        >
                          {formatLabel(request.priority)}
                        </span>
                      </div>

                      <div className="sr-mobile-item-bottom">
                        <span className="sr-cell-date">
                          {formatDate(request.created_at)}
                        </span>

                        <button
                          type="button"
                          className="sr-link-btn"
                          onClick={() => setSelectedRequest(request)}
                        >
                          View Details
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </main>
      </div>

      {/* Create New Request Modal */}
      {createModalOpen && (
        <div
          className="sr-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sr-create-modal-title"
          onClick={closeCreateModal}
        >
          <div
            className="sr-modal sr-modal--form"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sr-modal-header">
              <h2 id="sr-create-modal-title">Create New Request</h2>

              <button
                type="button"
                aria-label="Close modal"
                className="sr-modal-close"
                onClick={closeCreateModal}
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

                {departmentsError && (
                  <div className="sr-alert sr-alert--danger" role="alert">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      error
                    </span>
                    <span>{departmentsError}</span>
                  </div>
                )}

                {/* Department */}
                <div className="sr-field">
                  <label htmlFor="sr-department">
                    Department{' '}
                    <span className="sr-required" aria-hidden="true">
                      *
                    </span>
                  </label>

                  <select
                    id="sr-department"
                    name="department"
                    value={formData.department}
                    onChange={handleChange}
                    disabled={loadingDepartments || submitting}
                    required
                  >
                    <option value="" disabled>
                      {loadingDepartments
                        ? 'Loading departments...'
                        : 'Select Department'}
                    </option>

                    {departments.map((department) => (
                      <option
                        key={department.department_id}
                        value={department.department_id}
                      >
                        {department.department_name}
                      </option>
                    ))}
                  </select>

                  {selectedDepartment?.description && (
                    <span className="sr-field-hint">
                      {selectedDepartment.description}
                    </span>
                  )}
                </div>

                {/* Service Category */}
                <div className="sr-field">
                  <label htmlFor="sr-category">
                    Service Category{' '}
                    <span className="sr-required" aria-hidden="true">
                      *
                    </span>
                  </label>

                  <select
                    id="sr-category"
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    disabled={
                      !formData.department ||
                      loadingCategories ||
                      submitting
                    }
                    required
                  >
                    <option value="" disabled>
                      {loadingCategories
                        ? 'Loading categories...'
                        : !formData.department
                          ? 'Select Department First'
                          : categories.length === 0
                            ? 'No categories available'
                            : 'Select Service Category'}
                    </option>

                    {categories.map((category) => (
                      <option
                        key={category.category_id}
                        value={category.category_id}
                      >
                        {category.category_name}
                      </option>
                    ))}
                  </select>

                  {categoriesError ? (
                    <span className="sr-field-hint sr-field-hint--error">
                      {categoriesError}
                    </span>
                  ) : (
                    selectedCategory?.description && (
                      <span className="sr-field-hint">
                        {selectedCategory.description}
                      </span>
                    )
                  )}
                </div>

                {/* Subject */}
                <div className="sr-field">
                  <label htmlFor="sr-subject">
                    Request Subject{' '}
                    <span className="sr-required" aria-hidden="true">
                      *
                    </span>
                  </label>

                  <input
                    id="sr-subject"
                    name="subject"
                    type="text"
                    placeholder="Enter request subject"
                    value={formData.subject}
                    onChange={handleChange}
                    maxLength={200}
                    disabled={submitting}
                    required
                  />
                </div>

                {/* Description */}
                <div className="sr-field">
                  <label htmlFor="sr-description">
                    Description{' '}
                    <span className="sr-required" aria-hidden="true">
                      *
                    </span>
                  </label>

                  <textarea
                    id="sr-description"
                    name="description"
                    rows={3}
                    placeholder="Describe your request in detail"
                    value={formData.description}
                    onChange={handleChange}
                    disabled={submitting}
                    required
                  />
                </div>

                {/* Priority */}
                <div className="sr-field">
                  <label htmlFor="sr-priority">Priority</label>

                  <select
                    id="sr-priority"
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
              </div>

              <div className="sr-modal-footer sr-modal-footer--actions">
                <button
                  type="button"
                  className="sr-btn sr-btn--secondary"
                  onClick={closeCreateModal}
                  disabled={submitting}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="sr-btn sr-btn--primary"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Request Details Modal */}
      {selectedRequest && (
        <div
          className="sr-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sr-details-title"
          onClick={() => setSelectedRequest(null)}
        >
          <div
            className="sr-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sr-modal-header">
              <div className="sr-modal-title-group">
                <span className="sr-cell-id">
                  UCF-{selectedRequest.request_id}
                </span>

                <span
                  className={`sr-status-badge sr-status-badge--${getStatusVariant(
                    selectedRequest.status
                  )}`}
                >
                  {formatLabel(selectedRequest.status)}
                </span>
              </div>

              <button
                type="button"
                aria-label="Close request details"
                className="sr-modal-close"
                onClick={() => setSelectedRequest(null)}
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
              <h3 id="sr-details-title">
                {selectedRequest.subject}
              </h3>

              <p className="sr-modal-description">
                {selectedRequest.description}
              </p>

              <div className="sr-details-grid">
                <div className="sr-detail-item">
                  <span className="sr-detail-label">Department</span>
                  <span className="sr-detail-value">
                    {selectedRequest.department_name}
                  </span>
                </div>

                <div className="sr-detail-item">
                  <span className="sr-detail-label">Category</span>
                  <span className="sr-detail-value">
                    {selectedRequest.category_name}
                  </span>
                </div>

                <div className="sr-detail-item">
                  <span className="sr-detail-label">Priority</span>
                  <span
                    className={`sr-priority sr-priority--${getPriorityVariant(
                      selectedRequest.priority
                    )}`}
                  >
                    {formatLabel(selectedRequest.priority)}
                  </span>
                </div>

                <div className="sr-detail-item">
                  <span className="sr-detail-label">Status</span>
                  <span className="sr-detail-value">
                    {formatLabel(selectedRequest.status)}
                  </span>
                </div>

                {selectedRequest.created_at && (
                  <div className="sr-detail-item">
                    <span className="sr-detail-label">Submitted</span>
                    <span className="sr-detail-value">
                      {formatDateTime(selectedRequest.created_at)}
                    </span>
                  </div>
                )}

                {selectedRequest.updated_at && (
                  <div className="sr-detail-item">
                    <span className="sr-detail-label">Last Updated</span>
                    <span className="sr-detail-value">
                      {formatDateTime(selectedRequest.updated_at)}
                    </span>
                  </div>
                )}

                {selectedRequest.resolved_at && (
                  <div className="sr-detail-item sr-detail-item--full">
                    <span className="sr-detail-label">Resolved</span>
                    <span className="sr-detail-value">
                      {formatDateTime(selectedRequest.resolved_at)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="sr-modal-footer">
              <button
                type="button"
                className="sr-btn sr-btn--secondary"
                onClick={() => setSelectedRequest(null)}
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

export default ServiceRequests
