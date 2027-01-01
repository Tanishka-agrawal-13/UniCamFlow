
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api'

function FacultyManagement() {
  const navigate = useNavigate()

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const [faculty, setFaculty] = useState([])
  const [departments, setDepartments] = useState([])
  const [academicDepartments, setAcademicDepartments] = useState([])
  const [academicPrograms, setAcademicPrograms] = useState([])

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
    program_ids: [],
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

  const fetchAcademicData = useCallback(async () => {
    try {
      const response = await fetch(
        `${API}/admin/academics`,
        { headers }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load academic data')
      }

      setAcademicDepartments(
        (data.departments || []).filter(
          department => Number(department.is_active) === 1
        )
      )

      setAcademicPrograms(
        (data.programs || []).filter(
          program => Number(program.is_active) === 1
        )
      )
    } catch (err) {
      setError(err.message || 'Unable to load academic programs')
    }
  }, [headers])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDepartments()
      fetchAcademicData()
    }, 0)

    return () => clearTimeout(timer)
  }, [fetchDepartments, fetchAcademicData])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchFaculty()
    }, 0)

    return () => clearTimeout(timer)
  }, [fetchFaculty])

  const handleChange = (e) => {
    const { name, value } = e.target

    setForm(prev => ({
      ...prev,
      [name]: value,
      ...(name === 'department_id' && value !== 'faculty'
        ? { program_ids: [] }
        : {})
    }))
  }

  const handleProgramChange = (programId) => {
    setForm(prev => {
      const selected = prev.program_ids.includes(programId)

      return {
        ...prev,
        program_ids: selected
          ? prev.program_ids.filter(id => id !== programId)
          : [...prev.program_ids, programId]
      }
    })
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

    const assignedPrograms = (member.programs || []).map(
      program => Number(program.program_id)
    )

    setForm({
      name: member.name || '',
      email: member.email || '',
      department_id: assignedPrograms.length
        ? 'faculty'
        : member.department_id || '',
      program_ids: assignedPrograms,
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
        department_id: form.department_id === 'faculty'
          ? null
          : form.department_id || null,
        program_ids: form.department_id === 'faculty'
          ? form.program_ids
          : []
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
                Service Department
                <select
                  name="department_id"
                  value={form.department_id}
                  onChange={handleChange}
                >
                  <option value="">Select Department</option>

                  <option value="faculty">
                    Faculty / Teaching Staff
                  </option>

                  {departments.map(department => (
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

            {form.department_id === 'faculty' && (
              <div className="faculty-program-section">
                <h3>Academic Programs</h3>
                <p>Select all programs this faculty member will teach.</p>

                {academicDepartments.length === 0 ? (
                  <p>No active academic departments available.</p>
                ) : (
                  academicDepartments.map(department => {
                    const programs = academicPrograms.filter(
                      program =>
                        Number(program.academic_department_id) ===
                        Number(department.academic_department_id)
                    )

                    if (!programs.length) return null

                    return (
                      <div
                        className="faculty-program-group"
                        key={department.academic_department_id}
                      >
                        <h4>{department.department_name}</h4>

                        <div className="faculty-program-options">
                          {programs.map(program => (
                            <label key={program.program_id}>
                              <input
                                type="checkbox"
                                checked={form.program_ids.includes(
                                  Number(program.program_id)
                                )}
                                onChange={() =>
                                  handleProgramChange(
                                    Number(program.program_id)
                                  )
                                }
                              />

                              <span>
                                {program.program_name}
                                {program.program_code
                                  ? ` (${program.program_code})`
                                  : ''}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )
                  })
                )}

                <small>
                  {form.program_ids.length} program(s) selected.
                </small>
              </div>
            )}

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
            onChange={e => setSearch(e.target.value)}
          />

          <span>{faculty.length} member(s)</span>
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Faculty / Staff</th>
                <th>Service Department</th>
                <th>Academic Programs</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="5">Loading faculty and staff...</td>
                </tr>
              ) : faculty.length === 0 ? (
                <tr>
                  <td colSpan="5">No faculty or staff found.</td>
                </tr>
              ) : (
                faculty.map(member => (
                  <tr key={member.user_id}>
                    <td>
                      <strong>{member.name}</strong>
                      <small className="admin-table-subtext">
                        {member.email}
                      </small>
                    </td>

                    <td>
                     {member.programs?.length  ? 'Faculty / Teaching Staff' : member.department_name || 'Not assigned'}
                    </td>

                    <td>
                      {member.programs?.length
                        ? member.programs.map(program => (
                            <div key={program.program_id}>
                              {program.program_name}
                              <small className="admin-table-subtext">
                                {program.academic_department_name}
                              </small>
                            </div>
                          ))
                        : 'Not assigned'}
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
