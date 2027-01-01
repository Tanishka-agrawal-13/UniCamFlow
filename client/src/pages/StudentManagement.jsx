import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AdminLayout from '../components/AdminLayout'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api'

const EMPTY_FORM = {
  name: '',
  email: '',
  student_id: '',
  program_id: '',
  password: ''
}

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
  const [form, setForm] = useState(EMPTY_FORM)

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
    setForm({ ...EMPTY_FORM })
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
      setForm({ ...EMPTY_FORM })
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

  const pageSubtitle = role === 'staff'
    ? 'Manage students enrolled in your assigned academic programs.'
    : 'Manage students and their academic program assignments.'

  const pageContent = (
    <>
        {/* Page Header */}
        <section aria-label="Page Header" className="sm-page-header">
          <div className="sm-page-heading">
            <h1>{pageTitle}</h1>
            <p>{pageSubtitle}</p>
          </div>

          <button
            type="button"
            className="sr-btn sr-btn--primary sm-add-btn"
            onClick={openAddForm}
            disabled={!programs.length}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              add
            </span>
            <span>Add Student</span>
          </button>
        </section>

        {/* Feedback Messages */}
        {(error || message || (!programs.length && role)) && (
          <section aria-label="Feedback Messages" className="sm-alerts">
            {message && (
              <div
                role="status"
                aria-live="polite"
                className="sr-alert sr-alert--success sr-alert--dismissible"
              >
                <span className="sr-alert-content">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    check_circle
                  </span>
                  <span>{message}</span>
                </span>
                <button
                  type="button"
                  className="sr-alert-close"
                  aria-label="Dismiss success message"
                  onClick={() => setMessage('')}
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
                  aria-label="Dismiss error message"
                  onClick={() => setError('')}
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            )}

            {!programs.length && role && (
              <div className="sr-alert sm-alert--warning" role="status">
                <span className="sr-alert-content">
                  <span className="material-symbols-outlined" aria-hidden="true">
                    info
                  </span>
                  <span>
                    {role === 'staff'
                      ? 'No active academic programs are assigned to you. Contact the administrator.'
                      : 'Create an active academic program before adding students.'}
                  </span>
                </span>
              </div>
            )}
          </section>
        )}

        {/* Add / Edit Student Form Card */}
        {showForm && (
          <section aria-label="Add or Edit Student Form" className="sm-card">
            <div className="sm-card-header">
              <div className="sm-card-title-group">
                <span className="sm-card-icon" aria-hidden="true">
                  <span className="material-symbols-outlined">
                    {editingId ? 'edit' : 'person_add'}
                  </span>
                </span>
                <h2>{editingId ? 'Edit Student' : 'Add New Student'}</h2>
              </div>

              <span className="sm-mode-badge">
                {editingId ? 'Editing' : 'New Record'}
              </span>
            </div>

            <form className="sm-form" onSubmit={handleSubmit}>
              <div className="sm-form-grid">
                <div className="sm-field">
                  <label htmlFor="student-fullname">Full Name *</label>
                  <input
                    id="student-fullname"
                    name="name"
                    type="text"
                    placeholder="e.g. Maya Lin"
                    value={form.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="sm-field">
                  <label htmlFor="student-email">Email Address *</label>
                  <input
                    id="student-email"
                    name="email"
                    type="email"
                    placeholder="e.g. maya.lin@unicam.edu"
                    value={form.email}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="sm-field">
                  <label htmlFor="student-id-input">Student ID</label>
                  <input
                    id="student-id-input"
                    name="student_id"
                    type="text"
                    className="sm-input-mono"
                    placeholder="e.g. 204891"
                    value={form.student_id}
                    onChange={handleChange}
                  />
                </div>

                <div className="sm-field">
                  <label htmlFor="student-program">Academic Program *</label>
                  <select
                    id="student-program"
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
                </div>

                {!editingId && (
                  <div className="sm-field sm-field--full">
                    <label htmlFor="student-password">Initial Password *</label>
                    <input
                      id="student-password"
                      type="password"
                      name="password"
                      placeholder="Set a temporary initial password"
                      value={form.password}
                      onChange={handleChange}
                      minLength={8}
                      required
                      autoComplete="new-password"
                    />
                    <small className="sm-field-hint">
                      At least 8 characters.
                    </small>
                  </div>
                )}
              </div>

              <div className="sm-form-actions">
                <button
                  type="button"
                  className="sr-btn sr-btn--secondary"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="sr-btn sr-btn--primary"
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Save Changes'
                      : 'Create Student'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* Student Directory Card */}
        <section aria-label="Student Directory" className="sm-card">
          {/* Search Bar & Count */}
          <div className="sm-directory-toolbar">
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
                placeholder="Search name, email or student ID..."
                aria-label="Search students by name, email or student ID"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="sm-toolbar-right">
              <span className="sm-count-pill">
                <span className="material-symbols-outlined" aria-hidden="true">
                  groups
                </span>
                <span>
                  {students.length} {students.length === 1 ? 'Student' : 'Students'}
                </span>
              </span>

              <button
                type="button"
                className="sm-refresh-btn"
                aria-label="Refresh student list"
                title="Refresh"
                onClick={fetchStudents}
                disabled={loading}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  refresh
                </span>
              </button>
            </div>
          </div>

          {/* Loading State */}
          {loading ? (
            <div className="sm-state-box">
              <span className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">
                  hourglass_empty
                </span>
              </span>
              <h3>Loading student records...</h3>
              <p>Fetching current enrollments and academic program assignments.</p>
            </div>
          ) : students.length === 0 ? (
            <div className="sm-state-box">
              <span className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">
                  person_search
                </span>
              </span>
              <h3>No students found</h3>
              <p>
                {search.trim()
                  ? 'No student records match your current search. Try a different name, email, or student ID.'
                  : 'Add a student to get started with academic program assignments.'}
              </p>
              {search.trim() && (
                <button
                  type="button"
                  className="sm-clear-search-btn"
                  onClick={() => setSearch('')}
                >
                  Clear Search
                </button>
              )}
            </div>
          ) : (
            <div className="sm-table-wrap">
              <table className="sm-table">
                <thead>
                  <tr>
                    <th scope="col">Student</th>
                    <th scope="col">Student ID</th>
                    <th scope="col">Academic Program</th>
                    <th scope="col">Academic Department</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="sm-th-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => {
                    const isActive = Number(student.is_active) === 1
                    return (
                      <tr key={student.user_id}>
                        <td>
                          <div className="sm-student-cell">
                            <span className="sm-student-name">{student.name}</span>
                            <span className="sm-student-email">{student.email}</span>
                          </div>
                        </td>
                        <td className="sm-mono-cell">
                          {student.student_id || '—'}
                        </td>
                        <td>{student.program_name || 'Not assigned'}</td>
                        <td className="sm-muted-cell">
                          {student.academic_department_name || 'Not assigned'}
                        </td>
                        <td>
                          <span
                            className={`sm-status-pill ${
                              isActive
                                ? 'sm-status-pill--active'
                                : 'sm-status-pill--inactive'
                            }`}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="sm-td-actions">
                          <div className="sm-actions-group">
                            <button
                              type="button"
                              className="sm-action-btn sm-action-btn--edit"
                              onClick={() => openEditForm(student)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className={`sm-action-btn ${
                                isActive
                                  ? 'sm-action-btn--deactivate'
                                  : 'sm-action-btn--activate'
                              }`}
                              onClick={() => toggleStatus(student)}
                            >
                              {isActive ? 'Deactivate' : 'Activate'}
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
    </>
  )

  if (role === 'staff') {
    return (
      <div className="sm-page">
        <header className="sm-topbar">
          <div className="sm-topbar-inner">
            <Link to="/dashboard" className="sr-brand">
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
                    fill="#EEE8FF"
                  />
                </svg>
              </span>
              <span className="sr-brand-name">UniCamFlow</span>
            </Link>

            <button
              type="button"
              className="sm-back-pill"
              onClick={() => navigate('/dashboard')}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                arrow_back
              </span>
              <span>Back to Dashboard</span>
            </button>
          </div>
        </header>

        <main className="sm-main">{pageContent}</main>
      </div>
    )
  }

  return (
    <AdminLayout title={pageTitle}>
      {pageContent}
    </AdminLayout>
  )
}

export default StudentManagement
