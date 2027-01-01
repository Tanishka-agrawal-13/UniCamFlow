
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'

function ResourceAdmin() {
  const navigate = useNavigate()

  const [user, setUser] = useState(null)
  const [resources, setResources] = useState([])
  const [blocks, setBlocks] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [editingResource, setEditingResource] = useState(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')

  const emptyForm = {
    name: '',
    resource_type: '',
    block_id: '',
    floor: '',
    room_number: '',
    location: '',
    capacity: '',
    description: '',
    availability_status: 'available',
    is_bookable: true
  }

  const [formData, setFormData] = useState(emptyForm)

  const getToken = () =>
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  useEffect(() => {
    const storedUser =
      localStorage.getItem('user') ||
      sessionStorage.getItem('user')

    const token = getToken()

    if (!token || !storedUser) {
      navigate('/login')
      return
    }

    try {
      const parsedUser = JSON.parse(storedUser)
      setUser(parsedUser)

      if (parsedUser.role !== 'admin') {
        navigate('/dashboard')
      }
    } catch (err) {
      console.error(err)
      navigate('/login')
    }
  }, [navigate])

  const fetchResources = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await fetch(
        'https://unicamflow.onrender.com/api/admin/resources',
        {
          headers: {
            Authorization: `Bearer ${getToken()}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to load resources')
      }

      setResources(data.resources || [])
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to load resources')
    } finally {
      setLoading(false)
    }
  }

  const fetchBlocks = async () => {
    try {
      const response = await fetch(
        'https://unicamflow.onrender.com/api/admin/resources/blocks',
        {
          headers: {
            Authorization: `Bearer ${getToken()}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to load blocks')
      }

      setBlocks(data.blocks || [])
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to load blocks')
    }
  }

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchResources()
      fetchBlocks()
    }
  }, [user])

  const resourceTypes = useMemo(() => {
    const types = resources
      .map((resource) => resource.resource_type)
      .filter(Boolean)

    return [...new Set(types)]
  }, [resources])

  const filteredResources = useMemo(() => {
    return resources.filter((resource) => {
      const searchText = search.toLowerCase().trim()

      const matchesSearch =
        !searchText ||
        resource.resource_name?.toLowerCase().includes(searchText) ||
        resource.resource_type?.toLowerCase().includes(searchText) ||
        resource.room_number?.toLowerCase().includes(searchText) ||
        resource.location?.toLowerCase().includes(searchText) ||
        resource.block_name?.toLowerCase().includes(searchText)

      const matchesStatus =
        statusFilter === 'all' ||
        resource.availability_status === statusFilter

      const matchesType =
        typeFilter === 'all' ||
        resource.resource_type === typeFilter

      return matchesSearch && matchesStatus && matchesType
    })
  }, [resources, search, statusFilter, typeFilter])

  const openAddForm = () => {
    setEditingResource(null)
    setFormData({ ...emptyForm })
    setError('')
    setShowForm(true)
  }

  const openEditForm = (resource) => {
    setEditingResource(resource)

    setFormData({
      name: resource.resource_name || '',
      resource_type: resource.resource_type || '',
      block_id: resource.block_id ?? '',
      floor: resource.floor_number ?? '',
      room_number: resource.room_number || '',
      location: resource.location || '',
      capacity: resource.capacity ?? '',
      description: resource.description || '',
      availability_status: resource.availability_status || 'available',
      is_bookable: Boolean(resource.is_bookable)
    })

    setError('')
    setShowForm(true)
  }

  const closeForm = () => {
    if (saving) return

    setShowForm(false)
    setEditingResource(null)
    setFormData({ ...emptyForm })
    setError('')
  }

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target

    setFormData((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!formData.name.trim()) {
      setError('Resource name is required.')
      return
    }

    if (!formData.resource_type.trim()) {
      setError('Resource type is required.')
      return
    }

    if (
      formData.availability_status &&
      !['available', 'unavailable', 'maintenance'].includes(
        formData.availability_status
      )
    ) {
      setError('Invalid resource status.')
      return
    }

    try {
      setSaving(true)
      setError('')

      const payload = {
        resource_name: formData.name.trim(),
        resource_type: formData.resource_type.trim(),
        block_id: formData.block_id || null,
        floor_number:
          formData.floor === '' ? null : Number(formData.floor),
        room_number: formData.room_number.trim() || null,
        location: formData.location.trim() || null,
        capacity:
          formData.capacity === '' ? null : Number(formData.capacity),
        description: formData.description.trim() || null,
        availability_status: formData.availability_status,
        is_bookable: Boolean(formData.is_bookable)
      }

      const url = editingResource
        ? `https://unicamflow.onrender.com/api/admin/resources/${editingResource.resource_id}`
        : 'https://unicamflow.onrender.com/api/admin/resources'

      const response = await fetch(url, {
        method: editingResource ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`
        },
        body: JSON.stringify(payload)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.message ||
            `Failed to ${editingResource ? 'update' : 'create'} resource`
        )
      }

      await fetchResources()
      closeForm()
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to save resource.')
    } finally {
      setSaving(false)
    }
  }

  const updateResourceStatus = async (resource, nextStatus) => {
    if (
      !['available', 'unavailable', 'maintenance'].includes(nextStatus)
    ) {
      setError('Invalid resource status.')
      return
    }

    if (resource.availability_status === nextStatus) return

    const confirmed = window.confirm(
      `Change "${resource.resource_name}" status to ${nextStatus}?`
    )

    if (!confirmed) return

    try {
      setError('')

      const response = await fetch(
        `https://unicamflow.onrender.com/api/admin/resources/${resource.resource_id}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${getToken()}`
          },
          body: JSON.stringify({
            availability_status: nextStatus
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to update resource status')
      }

      await fetchResources()
    } catch (err) {
      console.error(err)
      setError(err.message || 'Unable to update resource status.')
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')
    navigate('/login')
  }

  const getStatusLabel = (status) => {
    const labels = {
      available: 'Available',
      unavailable: 'Unavailable',
      maintenance: 'Maintenance'
    }

    return labels[status] || 'Unknown'
  }

  if (!user) {
    return (
      <div className="dashboard-page">
        <div className="admin-loading">Loading...</div>
      </div>
    )
  }

  return (
    <div className="dashboard-page">
      <nav className="dashboard-navbar">
        <div className="logo">
          UniCam<span>Flow</span>
        </div>

        <div className="dashboard-nav-right">
          <span className="user-name">{user.name}</span>

          <button className="logout-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </nav>

      <main className="dashboard-content">
        <section className="welcome-section">
          <div>
            <p className="dashboard-eyebrow">ADMINISTRATION</p>

            <h1>Resource Management</h1>

            <p>Manage campus spaces and facilities from one place.</p>

            <button
              className="back-dashboard-btn"
              onClick={() => navigate('/dashboard')}
            >
              ← Back to Dashboard
            </button>
          </div>

          <button className="primary-btn" onClick={openAddForm}>
            + Add Resource
          </button>
        </section>

        <section className="admin-resource-summary">
          <div className="summary-card">
            <span>Total Resources</span>
            <strong>{resources.length}</strong>
          </div>

          <div className="summary-card">
            <span>Available</span>
            <strong>
              {resources.filter(
                (resource) => resource.availability_status === 'available'
              ).length}
            </strong>
          </div>

          <div className="summary-card">
            <span>Bookable</span>
            <strong>
              {resources.filter((resource) => resource.is_bookable).length}
            </strong>
          </div>

          <div className="summary-card">
            <span>Maintenance</span>
            <strong>
              {resources.filter(
                (resource) => resource.availability_status === 'maintenance'
              ).length}
            </strong>
          </div>
        </section>

        <section className="admin-resource-panel">
          <div className="admin-resource-toolbar">
            <div>
              <h2>Campus Resources</h2>
              <p>Add, edit and manage spaces and facilities.</p>
            </div>

            <div className="admin-resource-filters">
              <input
                type="text"
                placeholder="Search resources..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />

              <select
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
              >
                <option value="all">All Types</option>

                {resourceTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="all">All Status</option>
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>
          </div>

          {error && !showForm && (
            <div className="admin-resource-error">{error}</div>
          )}

          {loading ? (
            <div className="admin-resource-empty">
              <div className="empty-icon">⏳</div>
              <h3>Loading resources...</h3>
            </div>
          ) : filteredResources.length === 0 ? (
            <div className="admin-resource-empty">
              <div className="empty-icon">🏢</div>
              <h3>No resources found</h3>
              <p>Try changing your filters or add a new resource.</p>

              <button className="primary-btn" onClick={openAddForm}>
                + Add Resource
              </button>
            </div>
          ) : (
            <div className="admin-resource-table-wrap">
              <table className="admin-resource-table">
                <thead>
                  <tr>
                    <th>Resource</th>
                    <th>Type</th>
                    <th>Location</th>
                    <th>Capacity</th>
                    <th>Booking</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredResources.map((resource) => (
                    <tr key={resource.resource_id}>
                      <td>
                        <div className="resource-table-name">
                          <strong>{resource.resource_name}</strong>

                          {resource.room_number && (
                            <span>Room {resource.room_number}</span>
                          )}

                          {resource.floor_number !== null &&
                            resource.floor_number !== undefined && (
                              <span>
                                {resource.floor_number === 0
                                  ? 'Ground Floor'
                                  : `Floor ${resource.floor_number}`}
                              </span>
                            )}
                        </div>
                      </td>

                      <td>{resource.resource_type}</td>

                      <td>
                        <div className="resource-location">
                          {resource.block_name && (
                            <span>{resource.block_name}</span>
                          )}

                          {resource.location && (
                            <small>{resource.location}</small>
                          )}
                        </div>
                      </td>

                      <td>{resource.capacity ?? '—'}</td>

                      <td>
                        <span
                          className={
                            resource.is_bookable
                              ? 'resource-badge badge-bookable'
                              : 'resource-badge badge-not-bookable'
                          }
                        >
                          {resource.is_bookable ? 'Bookable' : 'Not bookable'}
                        </span>
                      </td>

                      <td>
                        <span
                          className={`resource-badge ${
                            resource.availability_status === 'available'
                              ? 'badge-active'
                              : 'badge-inactive'
                          }`}
                        >
                          {getStatusLabel(resource.availability_status)}
                        </span>
                      </td>

                      <td>
                        <div className="resource-actions">
                          <button
                            className="resource-action-btn"
                            onClick={() => openEditForm(resource)}
                          >
                            Edit
                          </button>

                          <select
                            aria-label={`Change status for ${resource.resource_name}`}
                            value={resource.availability_status}
                            onChange={(event) =>
                              updateResourceStatus(resource, event.target.value)
                            }
                          >
                            <option value="available">Available</option>
                            <option value="unavailable">Unavailable</option>
                            <option value="maintenance">Maintenance</option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {showForm && (
        <div className="admin-resource-modal-overlay">
          <div className="admin-resource-modal">
            <div className="admin-resource-modal-header">
              <div>
                <p className="dashboard-eyebrow">RESOURCE MANAGEMENT</p>

                <h2>{editingResource ? 'Edit Resource' : 'Add Resource'}</h2>

                <p>Add the physical space or facility details.</p>
              </div>

              <button
                className="admin-modal-close"
                onClick={closeForm}
                disabled={saving}
              >
                ×
              </button>
            </div>

            {error && (
              <div className="admin-resource-error">{error}</div>
            )}

            <form className="admin-resource-form" onSubmit={handleSubmit}>
              <div className="admin-form-grid">
                <div className="form-group">
                  <label>Resource Name *</label>
                  <input
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="e.g. Room 14"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Resource Type *</label>
                  <input
                    name="resource_type"
                    value={formData.resource_type}
                    onChange={handleChange}
                    placeholder="e.g. Classroom"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Block</label>

                  <select
                    name="block_id"
                    value={formData.block_id}
                    onChange={handleChange}
                  >
                    <option value="">No Block / Separate Location</option>

                    {blocks.map((block) => (
                      <option
                        key={block.block_id}
                        value={block.block_id}
                      >
                        {block.block_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Floor (0 = Ground Floor)</label>
                  <input
                    type="number"
                    min="0"
                    name="floor"
                    value={formData.floor}
                    onChange={handleChange}
                    placeholder="e.g. 0"
                  />
                </div>

                <div className="form-group">
                  <label>Room / Space Number</label>
                  <input
                    name="room_number"
                    value={formData.room_number}
                    onChange={handleChange}
                    placeholder="e.g. 14 or Lab-1"
                  />
                </div>

                <div className="form-group">
                  <label>Capacity</label>
                  <input
                    type="number"
                    min="0"
                    name="capacity"
                    value={formData.capacity}
                    onChange={handleChange}
                    placeholder="e.g. 60"
                  />
                </div>

                <div className="form-group admin-form-full">
                  <label>Location</label>
                  <input
                    name="location"
                    value={formData.location}
                    onChange={handleChange}
                    placeholder="e.g. Near the library"
                  />
                </div>

                <div className="form-group admin-form-full">
                  <label>Description</label>
                  <input
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    placeholder="Optional resource details"
                  />
                </div>

                <div className="form-group">
                  <label>Availability Status</label>
                  <select
                    name="availability_status"
                    value={formData.availability_status}
                    onChange={handleChange}
                  >
                    <option value="available">Available</option>
                    <option value="unavailable">Unavailable</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>
              </div>

              <label className="admin-checkbox">
                <input
                  type="checkbox"
                  name="is_bookable"
                  checked={formData.is_bookable}
                  onChange={handleChange}
                />

                <span>This resource can be booked</span>
              </label>

              <div className="admin-resource-form-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingResource
                    ? 'Save Changes'
                    : 'Add Resource'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default ResourceAdmin
