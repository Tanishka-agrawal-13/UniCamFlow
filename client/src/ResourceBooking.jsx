import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import './App.css'

const API_BASE_URL = 'https://unicamflow.onrender.com'

const INITIAL_FORM_DATA = {
  resource_id: '',
  booking_date: '',
  start_time: '',
  end_time: '',
  purpose: '',
  participants: ''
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

function getTodayDateKey() {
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
  if (Number.isNaN(hour) || Number.isNaN(minute)) return String(value)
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

function getBookingStatusVariant(status) {
  switch (status) {
    case 'approved':
      return 'approved'
    case 'rejected':
      return 'rejected'
    case 'cancelled':
      return 'cancelled'
    case 'pending':
    default:
      return 'pending'
  }
}

function ResourceBooking() {
  const navigate = useNavigate()

  const [{ token, user }] = useState(readStoredAuth)
  const [profile, setProfile] = useState(null)
  const [avatarFailed, setAvatarFailed] = useState(false)

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const profileMenuRef = useRef(null)

  const [resources, setResources] = useState([])
  const [loadingResources, setLoadingResources] = useState(true)
  const [resourcesError, setResourcesError] = useState('')

  const [bookings, setBookings] = useState([])
  const [loadingBookings, setLoadingBookings] = useState(true)
  const [bookingsError, setBookingsError] = useState('')

  // Resource filters
  const [resourceSearch, setResourceSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [locationFilter, setLocationFilter] = useState('all')
  const [availabilityFilter, setAvailabilityFilter] = useState('all')
  const [minCapacity, setMinCapacity] = useState('')

  // Resource details modal
  const [detailsResource, setDetailsResource] = useState(null)

  // Booking filters
  const [bookingSearch, setBookingSearch] = useState('')
  const [bookingStatusFilter, setBookingStatusFilter] = useState('all')
  const [bookingTimeFilter, setBookingTimeFilter] = useState('all')

  // Booking modal & form
  const [bookingModalOpen, setBookingModalOpen] = useState(false)
  const [formData, setFormData] = useState(INITIAL_FORM_DATA)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  // Cancel modal & feedback banners
  const [bookingToCancel, setBookingToCancel] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')

  const [bannerSuccess, setBannerSuccess] = useState('')

  const todayKey = useMemo(() => getTodayDateKey(), [])

  const clearAuthAndRedirect = useCallback(() => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')
    navigate('/login')
  }, [navigate])

  const fetchResources = useCallback(async () => {
    if (!token) return
    setLoadingResources(true)
    setResourcesError('')

    try {
      const response = await fetch(`${API_BASE_URL}/api/bookings/resources`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      if (response.status === 401) {
        clearAuthAndRedirect()
        return
      }

      const data = await response.json()

      if (!response.ok) {
        setResourcesError(data.message || 'Failed to load resources.')
        return
      }

      setResources(Array.isArray(data.resources) ? data.resources : [])
    } catch {
      setResourcesError(
        'Unable to load available resources. Please check your connection and try again.'
      )
    } finally {
      setLoadingResources(false)
    }
  }, [token, clearAuthAndRedirect])

  const fetchMyBookings = useCallback(async () => {
    if (!token) return
    setLoadingBookings(true)
    setBookingsError('')

    try {
      const response = await fetch(`${API_BASE_URL}/api/bookings/my`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      if (response.status === 401) {
        clearAuthAndRedirect()
        return
      }

      const data = await response.json()

      if (!response.ok) {
        setBookingsError(data.message || 'Failed to load bookings.')
        return
      }

      setBookings(Array.isArray(data.bookings) ? data.bookings : [])
    } catch {
      setBookingsError(
        'Unable to load bookings. Please check your connection and try again.'
      )
    } finally {
      setLoadingBookings(false)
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
      const [resourcesResult, bookingsResult, profileResult] =
        await Promise.allSettled([
          fetch(`${API_BASE_URL}/api/bookings/resources`, { headers }),
          fetch(`${API_BASE_URL}/api/bookings/my`, { headers }),
          fetch(`${API_BASE_URL}/api/profile`, { headers })
        ])

      if (cancelled) return

      const authFailed = [resourcesResult, bookingsResult, profileResult].some(
        (result) => result.status === 'fulfilled' && result.value.status === 401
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
              setResourcesError(data.message || 'Failed to load resources.')
            }
          }
        } catch {
          if (!cancelled) {
            setResourcesError('Failed to load resources.')
          }
        }
      } else if (!cancelled) {
        setResourcesError(
          'Unable to load available resources. Please check your connection and try again.'
        )
      }

      if (!cancelled) {
        setLoadingResources(false)
      }

      if (bookingsResult.status === 'fulfilled') {
        try {
          const data = await bookingsResult.value.json()
          if (!cancelled) {
            if (bookingsResult.value.ok) {
              setBookings(Array.isArray(data.bookings) ? data.bookings : [])
            } else {
              setBookingsError(data.message || 'Failed to load bookings.')
            }
          }
        } catch {
          if (!cancelled) {
            setBookingsError('Failed to load bookings.')
          }
        }
      } else if (!cancelled) {
        setBookingsError(
          'Unable to load bookings. Please check your connection and try again.'
        )
      }

      if (!cancelled) {
        setLoadingBookings(false)
      }

      if (profileResult.status === 'fulfilled' && profileResult.value.ok) {
        try {
          const data = await profileResult.value.json()
          if (!cancelled && data.profile) {
            setProfile(data.profile)
            setAvatarFailed(false)
          }
        } catch {
          // Non-critical; falls back to stored user info
        }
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
        if (!submitting) setBookingModalOpen(false)
        if (!cancelling) setBookingToCancel(null)
        setDetailsResource(null)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [submitting, cancelling])

  const openBookingModal = (resourceId = '') => {
    setSubmitError('')
    setFormData({
      ...INITIAL_FORM_DATA,
      resource_id: resourceId ? String(resourceId) : ''
    })
    setBookingModalOpen(true)
  }

  const closeBookingModal = () => {
    if (submitting) return
    setBookingModalOpen(false)
    setFormData(INITIAL_FORM_DATA)
    setSubmitError('')
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setSubmitError('')
    setFormData((current) => ({
      ...current,
      [name]: value
    }))
  }

  const selectedResource = useMemo(
    () =>
      resources.find(
        (resource) => String(resource.resource_id) === String(formData.resource_id)
      ) || null,
    [resources, formData.resource_id]
  )

  const handleSubmitBooking = async (e) => {
    e.preventDefault()
    setSubmitError('')

    if (
      !formData.resource_id ||
      !formData.booking_date ||
      !formData.start_time ||
      !formData.end_time ||
      !formData.purpose.trim()
    ) {
      setSubmitError('All required fields must be provided.')
      return
    }

    if (formData.booking_date < todayKey) {
      setSubmitError('Booking date cannot be in the past.')
      return
    }

    if (formData.end_time <= formData.start_time) {
      setSubmitError('End time must be after start time.')
      return
    }

    if (formData.participants !== '') {
      const count = Number(formData.participants)
      if (!Number.isInteger(count) || count <= 0) {
        setSubmitError('Participants must be a valid positive number.')
        return
      }
      if (selectedResource?.capacity && count > Number(selectedResource.capacity)) {
        setSubmitError(
          `This resource has a maximum capacity of ${selectedResource.capacity}.`
        )
        return
      }
    }

    setSubmitting(true)

    try {
      const response = await fetch(`${API_BASE_URL}/api/bookings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          resource_id: formData.resource_id,
          booking_date: formData.booking_date,
          start_time: formData.start_time,
          end_time: formData.end_time,
          purpose: formData.purpose.trim(),
          participants: formData.participants !== '' ? formData.participants : null
        })
      })

      if (response.status === 401) {
        clearAuthAndRedirect()
        return
      }

      const data = await response.json()

      if (!response.ok) {
        setSubmitError(data.message || 'Failed to submit booking request.')
        return
      }

      setBookingModalOpen(false)
      setFormData(INITIAL_FORM_DATA)
      setBannerSuccess(
        `Booking request submitted successfully. Booking ID: UCF-B${data.booking_id}`
      )

      await fetchMyBookings()
    } catch {
      setSubmitError(
        'Unable to connect to the server. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  const openCancelModal = (booking) => {
    setCancelError('')
    setBookingToCancel(booking)
  }

  const closeCancelModal = () => {
    if (cancelling) return
    setCancelError('')
    setBookingToCancel(null)
  }

  const confirmCancelBooking = async () => {
    if (!bookingToCancel) return

    setCancelling(true)
    setCancelError('')

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/bookings/${bookingToCancel.booking_id}/cancel`,
        {
          method: 'PUT',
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
        setCancelError(data.message || 'Failed to cancel booking.')
        return
      }

      const cancelledId = bookingToCancel.booking_id
      setBookingToCancel(null)
      setBannerSuccess(`Booking UCF-B${cancelledId} cancelled successfully.`)

      await fetchMyBookings()
    } catch {
      setCancelError('Unable to cancel booking. Please try again.')
    } finally {
      setCancelling(false)
    }
  }

  const handleClearResourceFilters = () => {
    setResourceSearch('')
    setTypeFilter('all')
    setLocationFilter('all')
    setAvailabilityFilter('all')
    setMinCapacity('')
  }

  const handleClearBookingFilters = () => {
    setBookingSearch('')
    setBookingStatusFilter('all')
    setBookingTimeFilter('all')
  }

  const handleLogout = () => {
    clearAuthAndRedirect()
  }

  const resourceTypes = useMemo(() => {
    const types = new Set()
    resources.forEach((resource) => {
      if (resource.resource_type) types.add(resource.resource_type)
    })
    return Array.from(types).sort()
  }, [resources])

  const resourceLocations = useMemo(() => {
    const locations = new Set()
    resources.forEach((resource) => {
      if (resource.location) locations.add(resource.location)
    })
    return Array.from(locations).sort()
  }, [resources])

  const filteredResources = useMemo(() => {
    const query = resourceSearch.trim().toLowerCase()
    const minCap = minCapacity !== '' ? Number(minCapacity) : null

    return resources.filter((resource) => {
      const nameText = String(resource.resource_name || '').toLowerCase()
      const typeText = String(resource.resource_type || '').toLowerCase()
      const locationText = String(resource.location || '').toLowerCase()
      const descText = String(resource.description || '').toLowerCase()

      const matchesSearch =
        !query ||
        nameText.includes(query) ||
        typeText.includes(query) ||
        locationText.includes(query) ||
        descText.includes(query)

      const matchesType =
        typeFilter === 'all' || resource.resource_type === typeFilter

      const matchesLocation =
        locationFilter === 'all' || resource.location === locationFilter

      const matchesAvailability =
        availabilityFilter === 'all' ||
        resource.availability_status === availabilityFilter

      const matchesCapacity =
        minCap === null ||
        Number.isNaN(minCap) ||
        minCap <= 0 ||
        (resource.capacity !== null &&
          resource.capacity !== undefined &&
          Number(resource.capacity) >= minCap)

      return (
        matchesSearch &&
        matchesType &&
        matchesLocation &&
        matchesAvailability &&
        matchesCapacity
      )
    })
  }, [
    resources,
    resourceSearch,
    typeFilter,
    locationFilter,
    availabilityFilter,
    minCapacity
  ])

  const hasResourceFilters =
    Boolean(resourceSearch.trim()) ||
    typeFilter !== 'all' ||
    locationFilter !== 'all' ||
    availabilityFilter !== 'all' ||
    minCapacity !== ''

  const filteredBookings = useMemo(() => {
    const query = bookingSearch.trim().toLowerCase()

    return bookings.filter((booking) => {
      const idText = `ucf-b${booking.booking_id}`.toLowerCase()
      const resourceName = String(booking.resource_name || '').toLowerCase()
      const purposeText = String(booking.purpose || '').toLowerCase()
      const locationText = String(booking.location || '').toLowerCase()

      const matchesSearch =
        !query ||
        idText.includes(query) ||
        String(booking.booking_id).includes(query) ||
        resourceName.includes(query) ||
        purposeText.includes(query) ||
        locationText.includes(query)

      const matchesStatus =
        bookingStatusFilter === 'all' || booking.status === bookingStatusFilter

      const bookingKey = normalizeDateKey(booking.booking_date)
      const matchesTime =
        bookingTimeFilter === 'all' ||
        (bookingTimeFilter === 'upcoming' && bookingKey >= todayKey) ||
        (bookingTimeFilter === 'past' && bookingKey < todayKey)

      return matchesSearch && matchesStatus && matchesTime
    })
  }, [bookings, bookingSearch, bookingStatusFilter, bookingTimeFilter, todayKey])

  const hasBookingFilters =
    Boolean(bookingSearch.trim()) ||
    bookingStatusFilter !== 'all' ||
    bookingTimeFilter !== 'all'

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
              aria-current="page"
              className="sr-nav-link sr-nav-link--active"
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
                <span className="sr-topbar-section">Resource Booking</span>
                <span className="sr-topbar-user">Welcome, {displayName}</span>
              </div>
            </div>

            <div className="sr-topbar-right">
              {/* Notifications Bell (temporary UI-only mock unread badge) */}
              <button
                type="button"
                aria-label="View notifications (2 unread)"
                className="sr-icon-btn"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  notifications
                </span>
                <span className="sr-unread-badge" aria-hidden="true">
                  2
                </span>
              </button>

              {/* Profile Dropdown */}
              <div className="sr-profile-menu" ref={profileMenuRef}>
                <button
                  type="button"
                  aria-expanded={profileMenuOpen}
                  aria-haspopup="true"
                  aria-controls="rb-profile-dropdown"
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
                    id="rb-profile-dropdown"
                    role="menu"
                    className="sr-dropdown"
                  >
                    <div className="sr-dropdown-header">
                      <p className="sr-dropdown-name">{displayName}</p>
                      <p className="sr-dropdown-id">Student ID · {studentId}</p>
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
          {bannerSuccess && (
            <div
              className="sr-alert sr-alert--success sr-alert--dismissible"
              role="status"
            >
              <div className="sr-alert-content">
                <span className="material-symbols-outlined" aria-hidden="true">
                  check_circle
                </span>
                <span>{bannerSuccess}</span>
              </div>
              <button
                type="button"
                aria-label="Dismiss message"
                className="sr-alert-close"
                onClick={() => setBannerSuccess('')}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          )}

          {/* Page Header + Search Bar (matching Stitch) */}
          <section className="sr-page-header">
            <div>
              <h1>Resource Booking</h1>
              <p>Find and book campus resources easily.</p>
            </div>

            <div className="rb-header-search">
              <span
                className="material-symbols-outlined rb-header-search-icon"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                aria-label="Search resources by name or type"
                placeholder="Search resources by name or type..."
                className="rb-header-search-input"
                value={resourceSearch}
                onChange={(e) => setResourceSearch(e.target.value)}
              />
            </div>
          </section>

          {/* Resource Filters */}
          <section aria-label="Resource Filters" className="rb-filter-card">
            <div className="rb-resource-filters rb-resource-filters--labeled">
              <div className="rb-filter-field">
                <label htmlFor="rb-filter-type">Resource Type</label>
                <select
                  id="rb-filter-type"
                  className="sr-filter-select"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  <option value="all">All Types</option>
                  {resourceTypes.map((type) => (
                    <option key={type} value={type}>
                      {formatLabel(type)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rb-filter-field">
                <label htmlFor="rb-filter-location">Location</label>
                <select
                  id="rb-filter-location"
                  className="sr-filter-select"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                >
                  <option value="all">All Locations</option>
                  {resourceLocations.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rb-filter-field">
                <label htmlFor="rb-filter-availability">Availability Status</label>
                <select
                  id="rb-filter-availability"
                  className="sr-filter-select"
                  value={availabilityFilter}
                  onChange={(e) => setAvailabilityFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="available">Available</option>
                </select>
              </div>

              <div className="rb-filter-field">
                <label htmlFor="rb-filter-capacity">Min Capacity</label>
                <input
                  id="rb-filter-capacity"
                  type="number"
                  min={1}
                  placeholder="Any capacity"
                  className="sr-filter-select"
                  value={minCapacity}
                  onChange={(e) => setMinCapacity(e.target.value)}
                />
              </div>
            </div>

            {hasResourceFilters && (
              <div className="rb-filter-actions">
                <button
                  type="button"
                  className="sr-link-btn"
                  onClick={handleClearResourceFilters}
                >
                  Clear filters
                </button>
              </div>
            )}
          </section>

          {/* SECTION 1: Available Resources */}
          <section aria-labelledby="rb-resources-heading" className="rb-section">
            <div className="rb-section-header">
              <h2 id="rb-resources-heading">Available Resources</h2>
              <span className="sr-count-label">
                {loadingResources
                  ? 'Loading...'
                  : `Showing ${filteredResources.length} ${filteredResources.length === 1 ? 'resource' : 'resources'}`}
              </span>
            </div>

            {/* Resources Grid / States */}
            {loadingResources ? (
              <div className="sr-card sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    hourglass_top
                  </span>
                </span>
                <h3>Loading resources...</h3>
                <p>Please wait while we fetch bookable campus resources.</p>
              </div>
            ) : resourcesError ? (
              <div className="sr-card sr-state">
                <span className="sr-state-icon sr-state-icon--danger">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    error
                  </span>
                </span>
                <h3>Failed to load resources</h3>
                <p>{resourcesError}</p>
                <button
                  type="button"
                  className="sr-btn sr-btn--primary"
                  onClick={fetchResources}
                >
                  Try Again
                </button>
              </div>
            ) : resources.length === 0 ? (
              <div className="sr-card sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    meeting_room
                  </span>
                </span>
                <h3>No resources available</h3>
                <p>There are currently no bookable campus resources available.</p>
              </div>
            ) : filteredResources.length === 0 ? (
              <div className="sr-card sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    search_off
                  </span>
                </span>
                <h3>No matching resources</h3>
                <p>Try adjusting your search or filter criteria.</p>
                <button
                  type="button"
                  className="sr-btn sr-btn--secondary"
                  onClick={handleClearResourceFilters}
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="rb-resource-grid">
                {filteredResources.map((resource) => (
                  <article key={resource.resource_id} className="rb-resource-card">
                    <div className="rb-resource-body">
                      <div className="rb-resource-badges">
                        <span className="rb-type-pill">
                          {formatLabel(resource.resource_type)}
                        </span>
                        <span className="rb-availability-pill">
                          <span className="rb-availability-dot" aria-hidden="true" />
                          <span>{formatLabel(resource.availability_status)}</span>
                        </span>
                      </div>

                      <h3>{resource.resource_name}</h3>

                      {resource.description && (
                        <p className="rb-resource-desc">{resource.description}</p>
                      )}

                      <div className="rb-resource-meta">
                        {resource.location && (
                          <div className="rb-meta-item">
                            <span
                              className="material-symbols-outlined"
                              aria-hidden="true"
                            >
                              location_on
                            </span>
                            <span>{resource.location}</span>
                          </div>
                        )}

                        {resource.capacity !== null &&
                          resource.capacity !== undefined && (
                            <div className="rb-meta-item">
                              <span
                                className="material-symbols-outlined"
                                aria-hidden="true"
                              >
                                groups
                              </span>
                              <span>Capacity: {resource.capacity}</span>
                            </div>
                          )}
                      </div>
                    </div>

                    <div className="rb-resource-footer rb-resource-footer--dual">
                      <button
                        type="button"
                        className="sr-btn sr-btn--secondary rb-card-btn"
                        onClick={() => setDetailsResource(resource)}
                      >
                        View Details
                      </button>
                      <button
                        type="button"
                        className="sr-btn sr-btn--primary rb-card-btn"
                        onClick={() => openBookingModal(resource.resource_id)}
                      >
                        Book Now
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* SECTION 2: My Bookings */}
          <section
            aria-labelledby="rb-bookings-heading"
            className="sr-card sr-card--flush"
          >
            <div className="sr-list-header">
              <div className="sr-list-title-row">
                <div>
                  <h2 id="rb-bookings-heading">My Bookings</h2>
                  <p className="rb-card-subtitle">
                    Track your resource booking requests and statuses.
                  </p>
                </div>

                <span className="sr-count-label">
                  {loadingBookings
                    ? 'Loading...'
                    : `Showing ${filteredBookings.length} ${filteredBookings.length === 1 ? 'booking' : 'bookings'}`}
                </span>
              </div>

              {/* Booking Search & Filters */}
              <div className="rb-booking-filters">
                <div className="sr-search-wrap">
                  <span
                    className="material-symbols-outlined sr-search-icon"
                    aria-hidden="true"
                  >
                    search
                  </span>
                  <input
                    type="search"
                    aria-label="Search bookings"
                    placeholder="Search by booking ID, resource, or purpose..."
                    className="sr-filter-input"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                  />
                </div>

                <select
                  aria-label="Filter bookings by status"
                  className="sr-filter-select"
                  value={bookingStatusFilter}
                  onChange={(e) => setBookingStatusFilter(e.target.value)}
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="cancelled">Cancelled</option>
                </select>

                <select
                  aria-label="Filter bookings by date"
                  className="sr-filter-select"
                  value={bookingTimeFilter}
                  onChange={(e) => setBookingTimeFilter(e.target.value)}
                >
                  <option value="all">All Dates</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="past">Past</option>
                </select>
              </div>
            </div>

            {loadingBookings ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    hourglass_top
                  </span>
                </span>
                <h3>Loading bookings...</h3>
                <p>Please wait while we fetch your booking history.</p>
              </div>
            ) : bookingsError ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--danger">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    error
                  </span>
                </span>
                <h3>Failed to load bookings</h3>
                <p>{bookingsError}</p>
                <button
                  type="button"
                  className="sr-btn sr-btn--primary"
                  onClick={fetchMyBookings}
                >
                  Try Again
                </button>
              </div>
            ) : bookings.length === 0 ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    event_busy
                  </span>
                </span>
                <h3>No Bookings Yet</h3>
                <p>
                  You haven&apos;t submitted any resource bookings yet. Select an
                  available resource above to get started.
                </p>
              </div>
            ) : filteredBookings.length === 0 ? (
              <div className="sr-state">
                <span className="sr-state-icon sr-state-icon--accent">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    search_off
                  </span>
                </span>
                <h3>No matching bookings</h3>
                <p>Try adjusting your search or filter criteria.</p>
                {hasBookingFilters && (
                  <button
                    type="button"
                    className="sr-btn sr-btn--secondary"
                    onClick={handleClearBookingFilters}
                  >
                    Clear Filters
                  </button>
                )}
              </div>
            ) : (
              <div className="rb-bookings-list">
                {filteredBookings.map((booking) => {
                  const canCancel =
                    booking.status === 'pending' || booking.status === 'approved'

                  return (
                    <article key={booking.booking_id} className="rb-booking-card">
                      <div className="rb-booking-top">
                        <div className="rb-booking-heading">
                          <div className="rb-booking-id-row">
                            <span className="sr-cell-id">
                              UCF-B{booking.booking_id}
                            </span>
                            {booking.resource_type && (
                              <span className="rb-type-pill rb-type-pill--sm">
                                {formatLabel(booking.resource_type)}
                              </span>
                            )}
                          </div>
                          <h3>{booking.resource_name}</h3>
                        </div>

                        <span
                          className={`rb-status-pill rb-status-pill--${getBookingStatusVariant(
                            booking.status
                          )}`}
                        >
                          {formatLabel(booking.status)}
                        </span>
                      </div>

                      <p className="rb-booking-purpose">{booking.purpose}</p>

                      <div className="rb-booking-meta">
                        <span className="rb-meta-item">
                          <span
                            className="material-symbols-outlined"
                            aria-hidden="true"
                          >
                            calendar_today
                          </span>
                          <span>{formatDate(booking.booking_date)}</span>
                        </span>

                        <span className="rb-meta-item">
                          <span
                            className="material-symbols-outlined"
                            aria-hidden="true"
                          >
                            schedule
                          </span>
                          <span>
                            {formatTime(booking.start_time)} –{' '}
                            {formatTime(booking.end_time)}
                          </span>
                        </span>

                        {booking.location && (
                          <span className="rb-meta-item">
                            <span
                              className="material-symbols-outlined"
                              aria-hidden="true"
                            >
                              location_on
                            </span>
                            <span>{booking.location}</span>
                          </span>
                        )}

                        {booking.participants !== null &&
                          booking.participants !== undefined && (
                            <span className="rb-meta-item">
                              <span
                                className="material-symbols-outlined"
                                aria-hidden="true"
                              >
                                groups
                              </span>
                              <span>{booking.participants} participants</span>
                            </span>
                          )}
                      </div>

                      {booking.remarks && (
                        <div className="rb-remarks">
                          <strong>Remarks:</strong> {booking.remarks}
                        </div>
                      )}

                      {canCancel && (
                        <div className="rb-booking-actions">
                          <button
                            type="button"
                            className="rb-cancel-btn"
                            onClick={() => openCancelModal(booking)}
                          >
                            <span
                              className="material-symbols-outlined"
                              aria-hidden="true"
                            >
                              cancel
                            </span>
                            <span>Cancel Booking</span>
                          </button>
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </main>
      </div>

      {/* Book Resource Modal */}
      {bookingModalOpen && (
        <div
          className="sr-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rb-modal-title"
          onClick={closeBookingModal}
        >
          <div
            className="sr-modal sr-modal--form"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sr-modal-header">
              <h2 id="rb-modal-title">Book Resource</h2>
              <button
                type="button"
                aria-label="Close booking form"
                className="sr-modal-close"
                onClick={closeBookingModal}
                disabled={submitting}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form className="sr-modal-form" onSubmit={handleSubmitBooking}>
              <div className="sr-modal-body">
                {submitError && (
                  <div className="sr-alert sr-alert--danger" role="alert">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      error
                    </span>
                    <span>{submitError}</span>
                  </div>
                )}

                {/* Resource Select */}
                <div className="sr-field">
                  <label htmlFor="rb-resource-id">
                    Resource{' '}
                    <span className="sr-required" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="rb-resource-id"
                    name="resource_id"
                    value={formData.resource_id}
                    onChange={handleChange}
                    disabled={submitting}
                    required
                  >
                    <option value="" disabled>
                      Select Resource
                    </option>
                    {resources.map((resource) => (
                      <option
                        key={resource.resource_id}
                        value={resource.resource_id}
                      >
                        {resource.resource_name}
                        {resource.location ? ` — ${resource.location}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selected Resource Summary */}
                {selectedResource && (
                  <div className="rb-selected-info">
                    <div className="rb-selected-top">
                      <strong>{selectedResource.resource_name}</strong>
                      <span className="rb-type-pill rb-type-pill--sm">
                        {formatLabel(selectedResource.resource_type)}
                      </span>
                    </div>
                    {selectedResource.description && (
                      <p>{selectedResource.description}</p>
                    )}
                    <div className="rb-selected-meta">
                      {selectedResource.location && (
                        <span>{selectedResource.location}</span>
                      )}
                      {selectedResource.capacity !== null &&
                        selectedResource.capacity !== undefined && (
                          <span>Capacity: {selectedResource.capacity}</span>
                        )}
                    </div>
                  </div>
                )}

                {/* Date */}
                <div className="sr-field">
                  <label htmlFor="rb-booking-date">
                    Booking Date{' '}
                    <span className="sr-required" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="rb-booking-date"
                    name="booking_date"
                    type="date"
                    min={todayKey}
                    value={formData.booking_date}
                    onChange={handleChange}
                    disabled={submitting}
                    required
                  />
                </div>

                {/* Time Row */}
                <div className="rb-time-row">
                  <div className="sr-field">
                    <label htmlFor="rb-start-time">
                      Start Time{' '}
                      <span className="sr-required" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="rb-start-time"
                      name="start_time"
                      type="time"
                      value={formData.start_time}
                      onChange={handleChange}
                      disabled={submitting}
                      required
                    />
                  </div>

                  <div className="sr-field">
                    <label htmlFor="rb-end-time">
                      End Time{' '}
                      <span className="sr-required" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="rb-end-time"
                      name="end_time"
                      type="time"
                      value={formData.end_time}
                      onChange={handleChange}
                      disabled={submitting}
                      required
                    />
                  </div>
                </div>

                {/* Purpose */}
                <div className="sr-field">
                  <label htmlFor="rb-purpose">
                    Purpose{' '}
                    <span className="sr-required" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="rb-purpose"
                    name="purpose"
                    type="text"
                    maxLength={255}
                    placeholder="e.g. Project team meeting or workshop"
                    value={formData.purpose}
                    onChange={handleChange}
                    disabled={submitting}
                    required
                  />
                </div>

                {/* Participants */}
                <div className="sr-field">
                  <label htmlFor="rb-participants">Number of Participants</label>
                  <input
                    id="rb-participants"
                    name="participants"
                    type="number"
                    min={1}
                    max={selectedResource?.capacity || undefined}
                    placeholder="Optional"
                    value={formData.participants}
                    onChange={handleChange}
                    disabled={submitting}
                  />
                  {selectedResource?.capacity !== null &&
                    selectedResource?.capacity !== undefined && (
                      <span className="sr-field-hint">
                        Maximum capacity: {selectedResource.capacity}
                      </span>
                    )}
                </div>
              </div>

              <div className="sr-modal-footer sr-modal-footer--actions">
                <button
                  type="button"
                  className="sr-btn sr-btn--secondary"
                  onClick={closeBookingModal}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sr-btn sr-btn--primary"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting...' : 'Submit Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Resource Details Modal */}
      {detailsResource && (
        <div
          className="sr-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rb-details-title"
          onClick={() => setDetailsResource(null)}
        >
          <div
            className="sr-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sr-modal-header">
              <div className="sr-modal-title-group">
                <span className="rb-type-pill">
                  {formatLabel(detailsResource.resource_type)}
                </span>
                <h2 id="rb-details-title">{detailsResource.resource_name}</h2>
              </div>
              <button
                type="button"
                aria-label="Close resource details"
                className="sr-modal-close"
                onClick={() => setDetailsResource(null)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="sr-modal-body">
              <div className="sr-details-grid">
                <div className="sr-detail-item">
                  <span className="sr-detail-label">Location</span>
                  <span className="sr-detail-value">
                    {detailsResource.location || '—'}
                  </span>
                </div>

                <div className="sr-detail-item">
                  <span className="sr-detail-label">Capacity</span>
                  <span className="sr-detail-value">
                    {detailsResource.capacity !== null &&
                    detailsResource.capacity !== undefined
                      ? `${detailsResource.capacity} seats`
                      : '—'}
                  </span>
                </div>

                <div className="sr-detail-item sr-detail-item--full">
                  <span className="sr-detail-label">Availability</span>
                  <span className="sr-detail-value">
                    {formatLabel(detailsResource.availability_status)}
                  </span>
                </div>
              </div>

              {detailsResource.description && (
                <div className="sr-detail-item">
                  <span className="sr-detail-label">Description</span>
                  <p className="sr-modal-description">
                    {detailsResource.description}
                  </p>
                </div>
              )}
            </div>

            <div className="sr-modal-footer sr-modal-footer--actions">
              <button
                type="button"
                className="sr-btn sr-btn--secondary"
                onClick={() => setDetailsResource(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="sr-btn sr-btn--primary"
                onClick={() => {
                  const id = detailsResource.resource_id
                  setDetailsResource(null)
                  openBookingModal(id)
                }}
              >
                Book Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Confirmation Modal */}
      {bookingToCancel && (
        <div
          className="sr-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rb-cancel-title"
          onClick={closeCancelModal}
        >
          <div
            className="sr-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sr-modal-header">
              <h2 id="rb-cancel-title">Cancel Booking</h2>
              <button
                type="button"
                aria-label="Close confirmation"
                className="sr-modal-close"
                onClick={closeCancelModal}
                disabled={cancelling}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="sr-modal-body">
              {cancelError && (
                <div className="sr-alert sr-alert--danger" role="alert">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    error
                  </span>
                  <span>{cancelError}</span>
                </div>
              )}

              <p className="sr-modal-description">
                Are you sure you want to cancel your booking{' '}
                <strong>UCF-B{bookingToCancel.booking_id}</strong> for{' '}
                <strong>{bookingToCancel.resource_name}</strong> on{' '}
                {formatDate(bookingToCancel.booking_date)} (
                {formatTime(bookingToCancel.start_time)} –{' '}
                {formatTime(bookingToCancel.end_time)})?
              </p>
            </div>

            <div className="sr-modal-footer sr-modal-footer--actions">
              <button
                type="button"
                className="sr-btn sr-btn--secondary"
                onClick={closeCancelModal}
                disabled={cancelling}
              >
                Keep Booking
              </button>
              <button
                type="button"
                className="rb-cancel-confirm-btn"
                onClick={confirmCancelBooking}
                disabled={cancelling}
              >
                {cancelling ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ResourceBooking
