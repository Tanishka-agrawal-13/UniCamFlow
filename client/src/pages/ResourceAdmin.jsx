import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AdminLayout from '../components/AdminLayout'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api'

const ALLOWED_STATUSES = ['available', 'unavailable', 'maintenance']

const COMMON_CATEGORIES = [
  'Computer Lab',
  'Seminar Hall',
  'Conference Room',
  'Classroom',
  'Projector',
  'Library Hall',
  'Auditorium'
]

const EMPTY_FORM = {
  resource_name: '',
  resource_type: '',
  block_id: '',
  floor_number: '',
  room_number: '',
  location: '',
  capacity: '',
  description: '',
  availability_status: 'available',
  is_bookable: true
}

function formatResourceId(id) {
  if (id === undefined || id === null) return '—'
  return `RES-${id}`
}

function formatLocationSummary(resource) {
  const parts = []
  if (resource.block_name) parts.push(resource.block_name)
  if (resource.location) parts.push(resource.location)
  if (parts.length > 0) return parts.join(' · ')
  if (resource.room_number) return `Room ${resource.room_number}`
  return '—'
}

function formatDate(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10)
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

function getStatusMeta(resource) {
  const raw = String(resource?.availability_status || 'available').toLowerCase()
  if (raw === 'maintenance') {
    return { label: 'Under Maintenance', variant: 'maintenance' }
  }
  if (raw === 'unavailable') {
    return { label: 'Unavailable', variant: 'unavailable' }
  }
  if (resource?.is_currently_booked) {
    return { label: 'Booked', variant: 'booked' }
  }
  return { label: 'Available', variant: 'available' }
}

function readStoredUser() {
  const raw =
    localStorage.getItem('user') ||
    sessionStorage.getItem('user')
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function ResourceAdmin() {
  const navigate = useNavigate()

  const [user] = useState(readStoredUser)
  const [resources, setResources] = useState([])
  const [stats, setStats] = useState({
    total_resources: 0,
    available_resources: 0,
    booked_resources: 0,
    maintenance_resources: 0
  })
  const [blocks, setBlocks] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [detailsLoading, setDetailsLoading] = useState(false)

  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [locationFilter, setLocationFilter] = useState('all')

  // Modals
  const [showFormModal, setShowFormModal] = useState(false)
  const [editingResource, setEditingResource] = useState(null)
  const [formData, setFormData] = useState(EMPTY_FORM)

  const [detailsModalOpen, setDetailsModalOpen] = useState(false)
  const [selectedDetails, setSelectedDetails] = useState(null)

  const [deleteTarget, setDeleteTarget] = useState(null)

  const getToken = () =>
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')
    navigate('/login')
  }, [navigate])

  useEffect(() => {
    const token = getToken()
    if (!token || !user) {
      navigate('/login')
      return
    }
    if (user.role !== 'admin') {
      navigate('/dashboard')
    }
  }, [navigate, user])

  const fetchResources = useCallback(async () => {
    const token = getToken()
    if (!token) return

    try {
      setLoading(true)
      setError('')

      const response = await fetch(`${API}/admin/resources`, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (response.status === 401) {
        handleLogout()
        return
      }

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Failed to load resources')
      }

      const list = Array.isArray(data.resources) ? data.resources : []
      setResources(list)

      if (data.stats) {
        setStats({
          total_resources: Number(data.stats.total_resources) || 0,
          available_resources: Number(data.stats.available_resources) || 0,
          booked_resources: Number(data.stats.booked_resources) || 0,
          maintenance_resources: Number(data.stats.maintenance_resources) || 0
        })
      } else {
        setStats({
          total_resources: list.length,
          available_resources: list.filter(
            (r) => r.availability_status === 'available'
          ).length,
          booked_resources: list.filter((r) => r.is_currently_booked).length,
          maintenance_resources: list.filter(
            (r) => r.availability_status === 'maintenance'
          ).length
        })
      }
    } catch (err) {
      setError(err.message || 'Unable to load resources.')
    } finally {
      setLoading(false)
    }
  }, [handleLogout])

  useEffect(() => {
    if (user?.role !== 'admin') return
    let cancelled = false

    const loadInitial = async () => {
      const token = getToken()
      if (!token) return
      try {
        const [resResp, blkResp] = await Promise.all([
          fetch(`${API}/admin/resources`, {
            headers: { Authorization: `Bearer ${token}` }
          }),
          fetch(`${API}/admin/resources/blocks`, {
            headers: { Authorization: `Bearer ${token}` }
          })
        ])

        if (resResp.status === 401) {
          if (!cancelled) handleLogout()
          return
        }

        const resData = await resResp.json()
        if (!resResp.ok) {
          throw new Error(resData.message || 'Failed to load resources')
        }

        if (!cancelled) {
          const list = Array.isArray(resData.resources) ? resData.resources : []
          setResources(list)
          setStats(
            resData.stats
              ? {
                  total_resources: Number(resData.stats.total_resources) || 0,
                  available_resources: Number(resData.stats.available_resources) || 0,
                  booked_resources: Number(resData.stats.booked_resources) || 0,
                  maintenance_resources: Number(resData.stats.maintenance_resources) || 0
                }
              : {
                  total_resources: list.length,
                  available_resources: list.filter(
                    (r) => r.availability_status === 'available'
                  ).length,
                  booked_resources: list.filter((r) => r.is_currently_booked).length,
                  maintenance_resources: list.filter(
                    (r) => r.availability_status === 'maintenance'
                  ).length
                }
          )
          setError('')
        }

        if (blkResp.ok && !cancelled) {
          const blkData = await blkResp.json()
          setBlocks(Array.isArray(blkData.blocks) ? blkData.blocks : [])
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load resources.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadInitial()

    return () => {
      cancelled = true
    }
  }, [user, handleLogout])

  // Escape key closes topmost open modal
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      if (deleteTarget && !deleting) {
        setDeleteTarget(null)
      } else if (detailsModalOpen) {
        setDetailsModalOpen(false)
        setSelectedDetails(null)
      } else if (showFormModal && !saving) {
        setShowFormModal(false)
        setEditingResource(null)
        setFormError('')
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [deleteTarget, deleting, detailsModalOpen, showFormModal, saving])

  const categoryOptions = useMemo(() => {
    const set = new Set(
      resources.map((r) => r.resource_type).filter(Boolean)
    )
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [resources])

  const allCategorySuggestions = useMemo(() => {
    const set = new Set([...COMMON_CATEGORIES, ...categoryOptions])
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [categoryOptions])

  const locationOptions = useMemo(() => {
    const set = new Set()
    resources.forEach((r) => {
      if (r.block_name) set.add(r.block_name)
      if (r.location) set.add(r.location)
    })
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [resources])

  const filteredResources = useMemo(() => {
    const query = search.trim().toLowerCase()

    return resources.filter((resource) => {
      const formattedId = formatResourceId(resource.resource_id).toLowerCase()
      const numericId = String(resource.resource_id || '')

      const matchesSearch =
        !query ||
        resource.resource_name?.toLowerCase().includes(query) ||
        formattedId.includes(query) ||
        numericId === query ||
        resource.resource_type?.toLowerCase().includes(query) ||
        resource.location?.toLowerCase().includes(query) ||
        resource.block_name?.toLowerCase().includes(query) ||
        resource.room_number?.toLowerCase().includes(query)

      const matchesCategory =
        categoryFilter === 'all' ||
        resource.resource_type === categoryFilter

      const matchesStatus = (() => {
        if (statusFilter === 'all') return true
        if (statusFilter === 'booked') return Boolean(resource.is_currently_booked)
        return resource.availability_status === statusFilter
      })()

      const matchesLocation =
        locationFilter === 'all' ||
        resource.block_name === locationFilter ||
        resource.location === locationFilter

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStatus &&
        matchesLocation
      )
    })
  }, [resources, search, categoryFilter, statusFilter, locationFilter])

  const hasActiveFilters =
    search.trim() !== '' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all' ||
    locationFilter !== 'all'

  const clearFilters = () => {
    setSearch('')
    setCategoryFilter('all')
    setStatusFilter('all')
    setLocationFilter('all')
  }

  const openAddModal = () => {
    setEditingResource(null)
    setFormData(EMPTY_FORM)
    setFormError('')
    setShowFormModal(true)
  }

  const openEditModal = (resource) => {
    setEditingResource(resource)
    setFormData({
      resource_name: resource.resource_name || '',
      resource_type: resource.resource_type || '',
      block_id: resource.block_id ?? '',
      floor_number: resource.floor_number ?? '',
      room_number: resource.room_number || '',
      location: resource.location || '',
      capacity: resource.capacity ?? '',
      description: resource.description || '',
      availability_status: resource.availability_status || 'available',
      is_bookable: Boolean(resource.is_bookable)
    })
    setFormError('')
    setShowFormModal(true)
  }

  const closeFormModal = () => {
    if (saving) return
    setShowFormModal(false)
    setEditingResource(null)
    setFormData(EMPTY_FORM)
    setFormError('')
  }

  const handleFormChange = (event) => {
    const { name, value, type, checked } = event.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleFormSubmit = async (event) => {
    event.preventDefault()
    setFormError('')

    const trimmedName = formData.resource_name.trim()
    const trimmedCategory = formData.resource_type.trim()

    if (!trimmedName) {
      setFormError('Resource name is required.')
      return
    }

    if (!trimmedCategory) {
      setFormError('Category is required.')
      return
    }

    if (!ALLOWED_STATUSES.includes(formData.availability_status)) {
      setFormError('Please select a valid availability status.')
      return
    }

    let parsedCapacity = null
    if (formData.capacity !== '' && formData.capacity !== null) {
      const num = Number(formData.capacity)
      if (!Number.isInteger(num) || num < 0) {
        setFormError('Capacity must be a non-negative whole number.')
        return
      }
      parsedCapacity = num
    }

    try {
      setSaving(true)
      setError('')

      const payload = {
        resource_name: trimmedName,
        resource_type: trimmedCategory,
        block_id: formData.block_id ? Number(formData.block_id) : null,
        floor_number:
          String(formData.floor_number ?? '').trim() || null,
        room_number: formData.room_number.trim() || null,
        location: formData.location.trim() || null,
        capacity: parsedCapacity,
        description: formData.description.trim() || null,
        availability_status: formData.availability_status,
        is_bookable: Boolean(formData.is_bookable)
      }

      const url = editingResource
        ? `${API}/admin/resources/${editingResource.resource_id}`
        : `${API}/admin/resources`

      const response = await fetch(url, {
        method: editingResource ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`
        },
        body: JSON.stringify(payload)
      })

      if (response.status === 401) {
        handleLogout()
        return
      }

      const data = await response.json()
      if (!response.ok) {
        throw new Error(
          data.message ||
            `Failed to ${editingResource ? 'update' : 'create'} resource`
        )
      }

      await fetchResources()
      const actionLabel = editingResource ? 'Updated' : 'Added'
      setSuccessMessage(`${actionLabel} "${trimmedName}" successfully.`)
      setShowFormModal(false)
      setEditingResource(null)
      setFormData(EMPTY_FORM)
    } catch (err) {
      setFormError(err.message || 'Unable to save resource.')
    } finally {
      setSaving(false)
    }
  }

  const openDetailsModal = async (resource) => {
    setDetailsModalOpen(true)
    setDetailsLoading(true)
    setSelectedDetails({
      resource,
      bookings: [],
      maintenance_tickets: []
    })

    try {
      const response = await fetch(
        `${API}/admin/resources/${resource.resource_id}`,
        {
          headers: { Authorization: `Bearer ${getToken()}` }
        }
      )

      if (response.status === 401) {
        handleLogout()
        return
      }

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Failed to load resource details')
      }

      setSelectedDetails({
        resource: data.resource || resource,
        bookings: Array.isArray(data.bookings) ? data.bookings : [],
        maintenance_tickets: Array.isArray(data.maintenance_tickets)
          ? data.maintenance_tickets
          : []
      })
    } catch (err) {
      setError(err.message || 'Unable to load resource details.')
    } finally {
      setDetailsLoading(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return

    try {
      setDeleting(true)
      setError('')

      const response = await fetch(
        `${API}/admin/resources/${deleteTarget.resource_id}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${getToken()}` }
        }
      )

      if (response.status === 401) {
        handleLogout()
        return
      }

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Failed to delete resource')
      }

      setSuccessMessage(
        `Removed "${deleteTarget.resource_name}" (${formatResourceId(
          deleteTarget.resource_id
        )}).`
      )
      setDeleteTarget(null)
      await fetchResources()
    } catch (err) {
      setError(err.message || 'Unable to delete resource.')
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  if (!user) {
    return (
      <AdminLayout title="Resource Management">
        <div className="sm-state-box">
          <div className="sm-state-icon" aria-hidden="true">
            <span className="material-symbols-outlined">hourglass_empty</span>
          </div>
          <h3>Loading workspace...</h3>
        </div>
      </AdminLayout>
    )
  }

  const detailResource = selectedDetails?.resource
  const detailStatus = detailResource ? getStatusMeta(detailResource) : null
  const recentBookings = selectedDetails?.bookings || []
  const recentTickets = selectedDetails?.maintenance_tickets || []

  return (
    <AdminLayout
      title="Resource Management"
      user={user}
      onLogout={handleLogout}
    >
      <div className="rm-page">
        {/* Page Header */}
        <section aria-label="Page Header" className="sm-page-header">
          <div className="sm-page-heading">
            <span className="ad-eyebrow-pill fm-eyebrow">
              <span className="material-symbols-outlined" aria-hidden="true">
                admin_panel_settings
              </span>
              <span>Administration</span>
            </span>
            <h1>Resource Management</h1>
            <p>
              Manage campus resources, monitor availability, and track resource
              usage.
            </p>
          </div>

          <button
            type="button"
            className="sr-btn sr-btn--primary sm-add-btn"
            onClick={openAddModal}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              add
            </span>
            <span>Add Resource</span>
          </button>
        </section>

        {/* Feedback Banners */}
        {(successMessage || error) && (
          <section aria-label="Feedback Alerts" className="sm-alerts">
            {successMessage && (
              <div
                role="status"
                aria-live="polite"
                className="sr-alert sr-alert--success sr-alert--dismissible"
              >
                <span className="sr-alert-content">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    check_circle
                  </span>
                  <span>{successMessage}</span>
                </span>
                <button
                  type="button"
                  className="sr-alert-close"
                  aria-label="Dismiss success alert"
                  onClick={() => setSuccessMessage('')}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="sr-alert sr-alert--danger sr-alert--dismissible"
              >
                <span className="sr-alert-content">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    error
                  </span>
                  <span>{error}</span>
                </span>
                <button
                  type="button"
                  className="sr-alert-close"
                  aria-label="Dismiss error alert"
                  onClick={() => setError('')}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            )}
          </section>
        )}

        {/* 4 Summary Statistics Cards */}
        <section aria-label="Resource Statistics" className="ad-stats-grid">
          <article className="ad-stat-card">
            <div className="ad-stat-top">
              <span className="ad-stat-label">Total Resources</span>
              <span className="ad-stat-icon ad-stat-icon--accent" aria-hidden="true">
                <span className="material-symbols-outlined">inventory_2</span>
              </span>
            </div>
            <strong className="ad-stat-value">{stats.total_resources}</strong>
          </article>

          <article className="ad-stat-card">
            <div className="ad-stat-top">
              <span className="ad-stat-label">Available Resources</span>
              <span className="ad-stat-icon ad-stat-icon--success" aria-hidden="true">
                <span className="material-symbols-outlined">check_circle</span>
              </span>
            </div>
            <strong className="ad-stat-value">{stats.available_resources}</strong>
          </article>

          <article className="ad-stat-card">
            <div className="ad-stat-top">
              <span className="ad-stat-label">Currently Booked</span>
              <span className="ad-stat-icon ad-stat-icon--accent" aria-hidden="true">
                <span className="material-symbols-outlined">event_busy</span>
              </span>
            </div>
            <strong className="ad-stat-value">{stats.booked_resources}</strong>
          </article>

          <article className="ad-stat-card">
            <div className="ad-stat-top">
              <span className="ad-stat-label">Under Maintenance</span>
              <span className="ad-stat-icon ad-stat-icon--warning" aria-hidden="true">
                <span className="material-symbols-outlined">engineering</span>
              </span>
            </div>
            <strong className="ad-stat-value">{stats.maintenance_resources}</strong>
          </article>
        </section>

        {/* Search & Filters Bar */}
        <section aria-label="Search and Filters" className="rm-filter-card">
          <div className="rm-filter-grid">
            <div className="sm-search-wrap">
              <span
                className="material-symbols-outlined sm-search-icon"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                className="sm-search-input"
                aria-label="Search resources by name or ID"
                placeholder="Search resources by name or ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              aria-label="Filter by category"
              className="rm-filter-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Categories</option>
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              className="rm-filter-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="available">Available</option>
              <option value="booked">Currently Booked</option>
              <option value="maintenance">Under Maintenance</option>
              <option value="unavailable">Unavailable</option>
            </select>

            <select
              aria-label="Filter by location"
              className="rm-filter-select"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            >
              <option value="all">All Locations</option>
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="rm-clear-btn"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
            >
              Clear
            </button>
          </div>
        </section>

        {/* Resources Table Card */}
        <section aria-label="Resources Table" className="sm-card">
          {loading ? (
            <div className="sm-state-box">
              <div className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">hourglass_empty</span>
              </div>
              <h3>Loading resources...</h3>
              <p>Fetching campus spaces and availability from the database.</p>
            </div>
          ) : filteredResources.length === 0 ? (
            <div className="sm-state-box">
              <div className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">domain_disabled</span>
              </div>
              <h3>
                {hasActiveFilters
                  ? 'No resources match your filters'
                  : 'No resources found'}
              </h3>
              <p>
                {hasActiveFilters
                  ? 'Try adjusting your search query or clearing the active filters.'
                  : 'Add your first campus resource to begin managing bookings and availability.'}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  className="sm-clear-search-btn"
                  onClick={clearFilters}
                >
                  Clear Filters
                </button>
              ) : (
                <button
                  type="button"
                  className="sr-btn sr-btn--primary"
                  onClick={openAddModal}
                >
                  + Add Resource
                </button>
              )}
            </div>
          ) : (
            <div className="sm-table-wrap">
              <table className="sm-table">
                <thead>
                  <tr>
                    <th scope="col">Resource Name</th>
                    <th scope="col">Resource ID</th>
                    <th scope="col">Category</th>
                    <th scope="col">Location</th>
                    <th scope="col">Capacity</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="sm-th-actions">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredResources.map((resource) => {
                    const statusMeta = getStatusMeta(resource)

                    return (
                      <tr key={resource.resource_id}>
                        <td>
                          <div className="sm-student-cell">
                            <span className="sm-student-name">
                              {resource.resource_name}
                            </span>
                            {(resource.room_number || resource.floor_number) && (
                              <span className="sm-student-email">
                                {[
                                  resource.room_number
                                    ? `Room ${resource.room_number}`
                                    : null,
                                  resource.floor_number
                                    ? resource.floor_number === '0'
                                      ? 'Ground Floor'
                                      : `Floor ${resource.floor_number}`
                                    : null
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="sm-mono-cell">
                          {formatResourceId(resource.resource_id)}
                        </td>
                        <td className="sm-muted-cell">
                          {resource.resource_type}
                        </td>
                        <td>{formatLocationSummary(resource)}</td>
                        <td className="sm-mono-cell">
                          {resource.capacity ?? '—'}
                        </td>
                        <td>
                          <span
                            className={`rm-status-pill rm-status-pill--${statusMeta.variant}`}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className="sm-td-actions">
                          <div className="rm-icon-actions">
                            <button
                              type="button"
                              className="rm-icon-btn"
                              aria-label={`View details for ${resource.resource_name}`}
                              title="View Details"
                              onClick={() => openDetailsModal(resource)}
                            >
                              <span
                                className="material-symbols-outlined"
                                aria-hidden="true"
                              >
                                visibility
                              </span>
                            </button>

                            <button
                              type="button"
                              className="rm-icon-btn"
                              aria-label={`Edit ${resource.resource_name}`}
                              title="Edit Resource"
                              onClick={() => openEditModal(resource)}
                            >
                              <span
                                className="material-symbols-outlined"
                                aria-hidden="true"
                              >
                                edit
                              </span>
                            </button>

                            <button
                              type="button"
                              className="rm-icon-btn rm-icon-btn--danger"
                              aria-label={`Delete ${resource.resource_name}`}
                              title="Delete Resource"
                              onClick={() => setDeleteTarget(resource)}
                            >
                              <span
                                className="material-symbols-outlined"
                                aria-hidden="true"
                              >
                                delete
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Add / Edit Resource Modal */}
      {showFormModal && (
        <div
          className="rm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resource-form-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeFormModal()
          }}
        >
          <div className="rm-modal">
            <div className="rm-modal-header">
              <div className="rm-modal-title-group">
                <span className="sm-card-icon" aria-hidden="true">
                  <span className="material-symbols-outlined">
                    {editingResource ? 'edit' : 'domain_add'}
                  </span>
                </span>
                <h2 id="resource-form-title">
                  {editingResource ? 'Edit Resource' : 'Add Resource'}
                </h2>
              </div>

              <button
                type="button"
                className="rm-modal-close"
                aria-label="Close modal"
                onClick={closeFormModal}
                disabled={saving}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="rm-modal-body">
              {formError && (
                <div role="alert" className="sr-alert sr-alert--danger">
                  <span className="sr-alert-content">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      error
                    </span>
                    <span>{formError}</span>
                  </span>
                </div>
              )}

              <div className="sm-field">
                <label htmlFor="res-name">Resource Name *</label>
                <input
                  id="res-name"
                  name="resource_name"
                  type="text"
                  placeholder="e.g. Computer Lab B"
                  value={formData.resource_name}
                  onChange={handleFormChange}
                  required
                />
              </div>

              <div className="sm-form-grid">
                <div className="sm-field">
                  <label htmlFor="res-category">Category *</label>
                  <input
                    id="res-category"
                    name="resource_type"
                    type="text"
                    list="resource-category-options"
                    placeholder="e.g. Computer Lab"
                    value={formData.resource_type}
                    onChange={handleFormChange}
                    required
                  />
                  <datalist id="resource-category-options">
                    {allCategorySuggestions.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>

                <div className="sm-field">
                  <label htmlFor="res-capacity">Capacity</label>
                  <input
                    id="res-capacity"
                    name="capacity"
                    type="number"
                    min="0"
                    placeholder="e.g. 40"
                    value={formData.capacity}
                    onChange={handleFormChange}
                  />
                </div>

                <div className="sm-field">
                  <label htmlFor="res-location">Location</label>
                  <input
                    id="res-location"
                    name="location"
                    type="text"
                    placeholder="e.g. Block C, Floor 2"
                    value={formData.location}
                    onChange={handleFormChange}
                  />
                </div>

                <div className="sm-field">
                  <label htmlFor="res-status">Availability Status *</label>
                  <select
                    id="res-status"
                    name="availability_status"
                    value={formData.availability_status}
                    onChange={handleFormChange}
                    required
                  >
                    <option value="available">Available</option>
                    <option value="maintenance">Under Maintenance</option>
                    <option value="unavailable">Unavailable</option>
                  </select>
                </div>

                <div className="sm-field">
                  <label htmlFor="res-block">Campus Block</label>
                  <select
                    id="res-block"
                    name="block_id"
                    value={formData.block_id}
                    onChange={handleFormChange}
                  >
                    <option value="">No Block / Separate Location</option>
                    {blocks.map((b) => (
                      <option key={b.block_id} value={b.block_id}>
                        {b.block_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm-field">
                  <label htmlFor="res-room">Room / Space Number</label>
                  <input
                    id="res-room"
                    name="room_number"
                    type="text"
                    placeholder="e.g. 204 or Lab-1"
                    value={formData.room_number}
                    onChange={handleFormChange}
                  />
                </div>

                <div className="sm-field">
                  <label htmlFor="res-floor">Floor</label>
                  <input
                    id="res-floor"
                    name="floor_number"
                    type="text"
                    placeholder="e.g. 0 or 2"
                    value={formData.floor_number}
                    onChange={handleFormChange}
                  />
                </div>
              </div>

              <div className="sm-field">
                <label htmlFor="res-description">Description</label>
                <textarea
                  id="res-description"
                  name="description"
                  rows="3"
                  className="rm-textarea"
                  placeholder="Equipment, seating configuration, or usage guidelines..."
                  value={formData.description}
                  onChange={handleFormChange}
                />
              </div>

              <label className="rm-checkbox-row">
                <input
                  type="checkbox"
                  name="is_bookable"
                  checked={formData.is_bookable}
                  onChange={handleFormChange}
                />
                <span>Allow users to book this resource</span>
              </label>

              <div className="rm-modal-footer">
                <button
                  type="button"
                  className="sr-btn sr-btn--secondary"
                  onClick={closeFormModal}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sr-btn sr-btn--primary"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Save Resource'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Resource Details Modal */}
      {detailsModalOpen && detailResource && (
        <div
          className="rm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="details-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDetailsModalOpen(false)
              setSelectedDetails(null)
            }
          }}
        >
          <div className="rm-modal rm-modal--lg">
            <div className="rm-modal-header">
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '6px'
                  }}
                >
                  <span className="sm-mono-cell">
                    {formatResourceId(detailResource.resource_id)}
                  </span>
                  {detailStatus && (
                    <span
                      className={`rm-status-pill rm-status-pill--${detailStatus.variant}`}
                    >
                      {detailStatus.label}
                    </span>
                  )}
                </div>
                <h2 id="details-modal-title">
                  {detailResource.resource_name}
                </h2>
              </div>

              <button
                type="button"
                className="rm-modal-close"
                aria-label="Close details modal"
                onClick={() => {
                  setDetailsModalOpen(false)
                  setSelectedDetails(null)
                }}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="rm-modal-body">
              <div className="rm-details-box">
                <h3>Resource Information</h3>
                <p className="rm-details-desc">
                  {detailResource.description || 'No description provided.'}
                </p>
                <dl className="rm-details-dl">
                  <div>
                    <dt>Category</dt>
                    <dd>{detailResource.resource_type || '—'}</dd>
                  </div>
                  <div>
                    <dt>Location</dt>
                    <dd>{formatLocationSummary(detailResource)}</dd>
                  </div>
                  <div>
                    <dt>Capacity</dt>
                    <dd>
                      {detailResource.capacity !== null &&
                      detailResource.capacity !== undefined
                        ? `${detailResource.capacity} ${
                            detailResource.capacity === 1 ? 'unit' : 'seats'
                          }`
                        : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>Room / Floor</dt>
                    <dd>
                      {[
                        detailResource.room_number
                          ? `Room ${detailResource.room_number}`
                          : null,
                        detailResource.floor_number
                          ? detailResource.floor_number === '0'
                            ? 'Ground Floor'
                            : `Floor ${detailResource.floor_number}`
                          : null
                      ]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>Bookable</dt>
                    <dd>{detailResource.is_bookable ? 'Yes' : 'No'}</dd>
                  </div>
                  <div>
                    <dt>Added On</dt>
                    <dd>{formatDate(detailResource.created_at)}</dd>
                  </div>
                </dl>
              </div>

              <div className="rm-details-split">
                <div className="rm-details-box">
                  <span className="rm-mini-label">Booking Information</span>
                  {detailsLoading ? (
                    <p className="rm-details-desc">Loading booking data...</p>
                  ) : recentBookings.length > 0 ? (
                    <p className="rm-details-desc">
                      {detailResource.active_bookings_count || 0} active
                      booking(s) · {detailResource.total_bookings_count || 0}{' '}
                      total. Latest: {formatDate(recentBookings[0].booking_date)}{' '}
                      ({recentBookings[0].start_time?.slice(0, 5)}–
                      {recentBookings[0].end_time?.slice(0, 5)}) by{' '}
                      {recentBookings[0].booked_by_name || 'User'}.
                    </p>
                  ) : (
                    <p className="rm-details-desc">
                      No bookings recorded for this resource.
                    </p>
                  )}
                </div>

                <div className="rm-details-box">
                  <span className="rm-mini-label">Maintenance Status</span>
                  {detailsLoading ? (
                    <p className="rm-details-desc">
                      Loading maintenance data...
                    </p>
                  ) : recentTickets.length > 0 ? (
                    <p className="rm-details-desc">
                      {detailResource.open_maintenance_count || 0} open
                      ticket(s) · Latest: {recentTickets[0].issue_category} (
                      {recentTickets[0].status}).
                    </p>
                  ) : (
                    <p className="rm-details-desc">
                      Operational · No maintenance tickets recorded.
                    </p>
                  )}
                </div>
              </div>

              <div>
                <h3
                  style={{
                    margin: '0 0 8px',
                    fontSize: '15px',
                    fontFamily: '"Red Hat Display", sans-serif'
                  }}
                >
                  Recent Activity
                </h3>
                {detailsLoading ? (
                  <p className="rm-details-desc">Loading recent activity...</p>
                ) : recentBookings.length === 0 && recentTickets.length === 0 ? (
                  <p className="rm-details-desc">
                    No recent booking or maintenance activity.
                  </p>
                ) : (
                  <ul className="rm-activity-list">
                    {recentBookings.slice(0, 4).map((bk) => (
                      <li
                        key={`bk-${bk.booking_id}`}
                        className="rm-activity-item"
                      >
                        <strong>Booking #{bk.booking_id}</strong> ·{' '}
                        {formatDate(bk.booking_date)} (
                        {bk.start_time?.slice(0, 5)}–{bk.end_time?.slice(0, 5)})
                        — {bk.purpose} ({bk.status})
                      </li>
                    ))}
                    {recentTickets.slice(0, 4).map((mt) => (
                      <li
                        key={`mt-${mt.ticket_id}`}
                        className="rm-activity-item"
                      >
                        <strong>Maintenance #{mt.ticket_id}</strong> ·{' '}
                        {formatDate(mt.created_at)} — {mt.issue_category} (
                        {mt.status})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      {deleteTarget && (
        <div
          className="rm-modal-backdrop"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deleting) {
              setDeleteTarget(null)
            }
          }}
        >
          <div className="rm-modal rm-modal--sm">
            <div className="rm-modal-body">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '12px'
                }}
              >
                <span
                  className="rm-icon-btn rm-icon-btn--danger"
                  style={{ width: '40px', height: '40px', flexShrink: 0 }}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">delete</span>
                </span>
                <div>
                  <h2
                    id="delete-dialog-title"
                    style={{
                      margin: '0 0 6px',
                      fontSize: '18px',
                      fontFamily: '"Red Hat Display", sans-serif'
                    }}
                  >
                    Delete Resource?
                  </h2>
                  <p className="rm-details-desc">
                    Are you sure you want to remove{' '}
                    <strong>
                      {deleteTarget.resource_name} (
                      {formatResourceId(deleteTarget.resource_id)})
                    </strong>
                    ? This action cannot be undone.
                  </p>
                </div>
              </div>
            </div>

            <div className="rm-modal-footer">
              <button
                type="button"
                className="sr-btn sr-btn--secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rm-danger-btn"
                onClick={handleDeleteConfirm}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Delete Resource'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}

export default ResourceAdmin
