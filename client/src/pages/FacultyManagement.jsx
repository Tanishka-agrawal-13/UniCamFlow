
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import '../AdminPanel.css'

const API = 'http://localhost:5000/api'

function FacultyManagement() {
  const navigate = useNavigate()

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const [faculty, setFaculty] = useState([])
  const [departments, setDepartments] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [showForm, setShowForm] = useState(false)

  const emptyForm = {
    name: '',
    email: '',
    department_id: '',
    password: ''
  }

  const [form, setForm] = useState(emptyForm)

  const headers = useMemo(() => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  }), [token])

  const fetchFaculty = useCallback(async () => {
    try {
      setLoading(true)

      const response = await fetch(
        `${API}/admin/faculty?search=${encodeURIComponent(search)}`,
        { headers }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load faculty')
      }

      setFaculty(data.faculty || [])
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to load faculty and staff')
    } finally {
      setLoading(false)
    }
  }, [search, headers])

  const fetchDepartments = useCallback(async () => {
    try {
      const response = await fetch(
        `${API}/service-requests/departments`,
        { headers }
      )

      const data = await response.json()

      if (response.ok) {
        setDepartments(data.departments || [])
      }
    } catch (err) {
      console.error('Departments error:', err)
    }
  }, [headers])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDepartments()
    }, 0)

    return () => clearTimeout(timer)
  }, [fetchDepartments])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchFaculty()
    }, 0)

    return () => clearTimeout(timer)
  }, [fetchFaculty])

  const handleChange = (e) => {
    const { name, value } = e.target

    setForm((prev) => ({
      ...prev,
      [name]: value
    }))
  }

  const openAddForm = () => {
    setEditingId(null)
    setForm(emptyForm)
    setShowForm(true)
    setMessage('')
    setError('')
  }

  const openEditForm = (member) => {
    setEditingId(member.user_id)

    setForm({
      name: member.name || '',
      email: member.email || '',
      department_id: member.department_id || '',
      password: ''
    })

    setShowForm(true)
    setMessage('')
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const url = editingId
        ? `${API}/admin/faculty/${editingId}`
        : `${API}/admin/faculty`

      const body = {
        name: form.name.trim(),
        email: form.email.trim(),
        department_id: form.department_id || null
      }

      if (!editingId) {
        body.password = form.password
      }

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers,
        body: JSON.stringify(body)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to save account')
      }

      setMessage(data.message || 'Account saved successfully')
      setShowForm(false)
      setForm(emptyForm)

      await fetchFaculty()
    } catch (err) {
      setError(err.message || 'Unable to save faculty member')
    } finally {
      setSaving(false)
    }
  }

  const toggleStatus = async (member) => {
    const nextStatus = Number(member.is_active) === 1 ? 0 : 1

    const confirmed = window.confirm(
      `${nextStatus ? 'Activate' : 'Deactivate'} ${member.name}'s account?`
    )

    if (!confirmed) return

    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${API}/admin/faculty/${member.user_id}/status`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ is_active: nextStatus })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to update account status')
      }

      setMessage(data.message || 'Account status updated')
      await fetchFaculty()
    } catch (err) {
      setError(err.message || 'Unable to update account status')
    }
  }

  return (
    <div className="admin-page">
      <nav className="admin-page-navbar">
        <button
          className="admin-back-btn"
          onClick={() => navigate('/dashboard')}
        >
          ← Dashboard
        </button>

        <h2>Faculty & Staff Management</h2>

        <button
          className="admin-primary-btn"
          onClick={openAddForm}
        >
          + Add Faculty / Staff
        </button>
      </nav>

      <main className="admin-page-content">
        <div className="admin-page-heading">
          <div>
            <p className="dashboard-eyebrow">ADMINISTRATION</p>
            <h1>Faculty & Staff</h1>
            <p>
              View and manage faculty and staff accounts in your institution.
            </p>
          </div>
        </div>

        {message && <p className="admin-success">{message}</p>}
        {error && <p className="admin-error">{error}</p>}

        {showForm && (
          <form className="admin-form-card" onSubmit={handleSubmit}>
            <h2>
              {editingId ? 'Edit Faculty / Staff' : 'Add Faculty / Staff'}
            </h2>

            <div className="admin-form-grid">
              <label>
                Full Name *
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Email *
                <input
                  type="email"
                  name="email"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Department
                <select
                  name="department_id"
                  value={form.department_id}
                  onChange={handleChange}
                >
                  <option value="">Select Department</option>

                  {departments.map((department) => (
                    <option
                      key={department.department_id}
                      value={department.department_id}
                    >
                      {department.department_name}
                    </option>
                  ))}
                </select>
              </label>

              {!editingId && (
                <label>
                  Initial Password *
                  <input
                    type="password"
                    name="password"
                    value={form.password}
                    onChange={handleChange}
                    minLength={8}
                    required
                    autoComplete="new-password"
                  />

                  <small>
                    At least 8 characters. Share securely with the staff member.
                  </small>
                </label>
              )}
            </div>

            <div className="admin-form-actions">
              <button
                type="submit"
                disabled={saving}
                className="admin-primary-btn"
              >
                {saving
                  ? 'Saving...'
                  : editingId
                    ? 'Save Changes'
                    : 'Create Account'}
              </button>

              <button
                type="button"
                className="admin-secondary-btn"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="admin-toolbar">
          <input
            placeholder="Search name, email or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <span>{faculty.length} member(s)</span>
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Faculty / Staff</th>
                <th>Department</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="4">Loading faculty and staff...</td>
                </tr>
              ) : faculty.length === 0 ? (
                <tr>
                  <td colSpan="4">No faculty or staff found.</td>
                </tr>
              ) : (
                faculty.map((member) => (
                  <tr key={member.user_id}>
                    <td>
                      <strong>{member.name}</strong>
                      <small className="admin-table-subtext">
                        {member.email}
                      </small>
                    </td>

                    <td>
                      {member.department_name || 'Not assigned'}
                    </td>

                    <td>
                      <span
                        className={
                          Number(member.is_active) === 1
                            ? 'admin-status active'
                            : 'admin-status inactive'
                        }
                      >
                        {Number(member.is_active) === 1
                          ? 'Active'
                          : 'Inactive'}
                      </span>
                    </td>

                    <td className="admin-actions-cell">
                      <button
                        className="admin-small-btn"
                        onClick={() => openEditForm(member)}
                      >
                        Edit
                      </button>

                      <button
                        className="admin-small-btn"
                        onClick={() => toggleStatus(member)}
                      >
                        {Number(member.is_active) === 1
                          ? 'Deactivate'
                          : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  )
}

export default FacultyManagement
