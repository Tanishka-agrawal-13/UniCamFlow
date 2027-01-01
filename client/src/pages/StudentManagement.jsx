
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api'

function StudentManagement() {
  const navigate = useNavigate()

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const [role, setRole] = useState('')
  const [students, setStudents] = useState([])
  const [programs, setPrograms] = useState([])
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
    student_id: '',
    program_id: '',
    password: ''
  }

  const [form, setForm] = useState(emptyForm)

  const headers = useMemo(() => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  }), [token])

  const basePath = role === 'staff' ? '/faculty' : '/admin'
  const studentsUrl = `${API}${basePath}/students`

  const fetchPrograms = useCallback(async (currentRole) => {
    const url = currentRole === 'staff'
      ? `${API}/faculty/programs`
      : `${API}/admin/academics`

    const response = await fetch(url, { headers })
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Unable to load programs')
    }

    setPrograms(
      (data.programs || []).filter(
        (program) => Number(program.is_active ?? 1) === 1
      )
    )
  }, [headers])

  const fetchStudents = useCallback(async () => {
    try {
      setLoading(true)

      const response = await fetch(
        `${studentsUrl}?search=${encodeURIComponent(search)}`,
        { headers }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load students')
      }

      setStudents(data.students || [])
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to load students')
    } finally {
      setLoading(false)
    }
  }, [studentsUrl, search, headers])

  useEffect(() => {
    let cancelled = false

    const initialize = async () => {
      if (!token) {
        navigate('/login')
        return
      }

      try {
        const response = await fetch(`${API}/auth/me`, { headers })
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Authentication failed')
        }

        const currentRole = data.user.role

        if (!['admin', 'staff'].includes(currentRole)) {
          navigate('/dashboard')
          return
        }

        await fetchPrograms(currentRole)

        if (!cancelled) {
          setRole(currentRole)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load student management')
          setLoading(false)
        }
      }
    }

    initialize()

    return () => {
      cancelled = true
    }
  }, [token, headers, navigate, fetchPrograms])

useEffect(() => {
  if (!role) return

  const timer = setTimeout(() => {
    fetchStudents()
  }, 0)

  return () => clearTimeout(timer)
}, [role, fetchStudents])

  const handleChange = (e) => {
    setForm((previous) => ({
      ...previous,
      [e.target.name]: e.target.value
    }))
  }

  const openAddForm = () => {
    setEditingId(null)
    setForm({ ...emptyForm })
    setShowForm(true)
    setMessage('')
    setError('')
  }

  const openEditForm = (student) => {
    setEditingId(student.user_id)

    setForm({
      name: student.name || '',
      email: student.email || '',
      student_id: student.student_id || '',
      program_id: String(student.program_id || ''),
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
        ? `${studentsUrl}/${editingId}`
        : studentsUrl

      const body = {
        name: form.name.trim(),
        email: form.email.trim(),
        student_id: form.student_id.trim(),
        program_id: Number(form.program_id)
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
        throw new Error(data.message || 'Unable to save student')
      }

      setMessage(data.message || 'Student saved successfully')
      setShowForm(false)
      setForm({ ...emptyForm })
      await fetchStudents()
    } catch (err) {
      setError(err.message || 'Unable to save student')
    } finally {
      setSaving(false)
    }
  }

  const toggleStatus = async (student) => {
    const nextStatus = Number(student.is_active) === 1 ? 0 : 1

    if (!window.confirm(
      `${nextStatus ? 'Activate' : 'Deactivate'} ${student.name}'s account?`
    )) {
      return
    }

    try {
      setError('')
      setMessage('')

      const response = await fetch(
        `${studentsUrl}/${student.user_id}/status`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ is_active: nextStatus })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to update status')
      }

      setMessage(data.message || 'Student status updated')
      await fetchStudents()
    } catch (err) {
      setError(err.message || 'Unable to update student status')
    }
  }

  const pageTitle = role === 'staff'
    ? 'My Program Students'
    : 'Student Management'

  return (
    <div className="admin-page">
      <nav className="admin-page-navbar">
        <button
          className="admin-back-btn"
          onClick={() => navigate('/dashboard')}
        >
          ← Back to Dashboard
        </button>

        <span>UniCamFlow</span>
      </nav>

      <main className="admin-page-content">
        <div className="admin-page-header">
          <div>
            <h1>{pageTitle}</h1>
            <p>
              {role === 'staff'
                ? 'Manage students enrolled in your assigned academic programs.'
                : 'Manage students and their academic program assignments.'}
            </p>
          </div>

          <button
            className="admin-primary-btn"
            onClick={openAddForm}
            disabled={!programs.length}
          >
            + Add Student
          </button>
        </div>

        {error && (
          <div className="admin-alert error">
            {error}
          </div>
        )}

        {message && (
          <div className="admin-alert success">
            {message}
          </div>
        )}

        {!programs.length && role && (
          <p>
            {role === 'staff'
              ? 'No active academic programs are assigned to you. Contact the administrator.'
              : 'Create an active academic program before adding students.'}
          </p>
        )}

        {showForm && (
          <form className="admin-form-card" onSubmit={handleSubmit}>
            <h2>{editingId ? 'Edit Student' : 'Add New Student'}</h2>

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
                Student ID
                <input
                  name="student_id"
                  value={form.student_id}
                  onChange={handleChange}
                />
              </label>

              <label>
                Academic Program *
                <select
                  name="program_id"
                  value={form.program_id}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Academic Program</option>

                  {programs.map((program) => (
                    <option
                      key={program.program_id}
                      value={program.program_id}
                    >
                      {program.program_name}
                      {program.program_code
                        ? ` (${program.program_code})`
                        : ''}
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
                    At least 8 characters.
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
                    : 'Create Student'}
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
            placeholder="Search name, email or student ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <span>{students.length} student(s)</span>
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Student ID</th>
                <th>Academic Program</th>
                <th>Academic Department</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6">Loading students...</td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan="6">No students found.</td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student.user_id}>
                    <td>
                      <strong>{student.name}</strong>
                      <small className="admin-table-subtext">
                        {student.email}
                      </small>
                    </td>

                    <td>{student.student_id || '—'}</td>

                    <td>{student.program_name || 'Not assigned'}</td>

                    <td>
                      {student.academic_department_name || 'Not assigned'}
                    </td>

                    <td>
                      <span className={
                        Number(student.is_active) === 1
                          ? 'admin-status active'
                          : 'admin-status inactive'
                      }>
                        {Number(student.is_active) === 1
                          ? 'Active'
                          : 'Inactive'}
                      </span>
                    </td>

                    <td className="admin-actions-cell">
                      <button
                        className="admin-small-btn"
                        onClick={() => openEditForm(student)}
                      >
                        Edit
                      </button>

                      <button
                        className="admin-small-btn"
                        onClick={() => toggleStatus(student)}
                      >
                        {Number(student.is_active) === 1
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

export default StudentManagement
