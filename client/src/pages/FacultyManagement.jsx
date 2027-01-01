import { useCallback, useEffect, useMemo, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api'

const EMPTY_FORM = {
  name: '',
  email: '',
  department_id: '',
  program_ids: [],
  password: ''
}

function FacultyManagement() {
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
  const [form, setForm] = useState(EMPTY_FORM)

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
          (department) => Number(department.is_active) === 1
        )
      )

      setAcademicPrograms(
        (data.programs || []).filter(
          (program) => Number(program.is_active) === 1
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

    setForm((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'department_id' && value !== 'faculty'
        ? { program_ids: [] }
        : {})
    }))
  }

  const handleProgramChange = (programId) => {
    setForm((prev) => {
      const selected = prev.program_ids.includes(programId)

      return {
        ...prev,
        program_ids: selected
          ? prev.program_ids.filter((id) => id !== programId)
          : [...prev.program_ids, programId]
      }
    })
  }

  const openAddForm = () => {
    setEditingId(null)
    setForm({ ...EMPTY_FORM })
    setShowForm(true)
    setMessage('')
    setError('')
  }

  const openEditForm = (member) => {
    setEditingId(member.user_id)

    const assignedPrograms = (member.programs || []).map(
      (program) => Number(program.program_id)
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
      setForm({ ...EMPTY_FORM })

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
    <AdminLayout title="Faculty & Staff Management">
      {/* Page Header */}
      <section aria-label="Page Header" className="sm-page-header">
        <div className="sm-page-heading">
          <span className="ad-eyebrow-pill fm-eyebrow">
            <span className="material-symbols-outlined" aria-hidden="true">
              admin_panel_settings
            </span>
            <span>Administration</span>
          </span>
          <h1>Faculty &amp; Staff</h1>
          <p>
            View and manage faculty and staff accounts in your institution.
          </p>
        </div>

        <button
          type="button"
          className="sr-btn sr-btn--primary sm-add-btn"
          onClick={openAddForm}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            add
          </span>
          <span>Add Faculty / Staff</span>
        </button>
      </section>

      {/* Feedback Alerts */}
      {(message || error) && (
        <section aria-label="Feedback Alerts" className="sm-alerts">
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
        </section>
      )}

      {/* Add / Edit Faculty & Staff Form Card */}
      {showForm && (
        <section
          aria-label="Add or Edit Faculty and Staff Form"
          className="sm-card"
        >
          <div className="sm-card-header">
            <div className="sm-card-title-group">
              <span className="sm-card-icon" aria-hidden="true">
                <span className="material-symbols-outlined">
                  {editingId ? 'edit' : 'person_add'}
                </span>
              </span>
              <h2>
                {editingId ? 'Edit Faculty / Staff' : 'Add Faculty / Staff'}
              </h2>
            </div>

            <span className="sm-mode-badge">
              {editingId ? 'Editing' : 'New Account'}
            </span>
          </div>

          <form className="sm-form" onSubmit={handleSubmit}>
            <div className="sm-form-grid">
              <div className="sm-field">
                <label htmlFor="member-fullname">Full Name *</label>
                <input
                  id="member-fullname"
                  name="name"
                  type="text"
                  placeholder="e.g. Dr. Marcus Vance"
                  value={form.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="sm-field">
                <label htmlFor="member-email">Email Address *</label>
                <input
                  id="member-email"
                  type="email"
                  name="email"
                  placeholder="e.g. marcus.vance@unicam.edu"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="sm-field">
                <label htmlFor="member-department">Service Department</label>
                <select
                  id="member-department"
                  name="department_id"
                  value={form.department_id}
                  onChange={handleChange}
                >
                  <option value="">Select Department</option>
                  <option value="faculty">
                    Faculty / Teaching Staff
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
              </div>

              {!editingId && (
                <div className="sm-field">
                  <label htmlFor="member-password">Initial Password *</label>
                  <input
                    id="member-password"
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
                    At least 8 characters. Share securely with the staff member.
                  </small>
                </div>
              )}
            </div>

            {form.department_id === 'faculty' && (
              <div className="fm-program-section">
                <div className="fm-program-header">
                  <div>
                    <h3>Academic Programs</h3>
                    <p>
                      Select all programs this faculty member will teach.
                    </p>
                  </div>
                  <span className="sm-count-pill">
                    {form.program_ids.length} Selected
                  </span>
                </div>

                {academicDepartments.length === 0 ? (
                  <p className="fm-program-empty">
                    No active academic departments available.
                  </p>
                ) : (
                  <div className="fm-program-grid">
                    {academicDepartments.map((department) => {
                      const programs = academicPrograms.filter(
                        (program) =>
                          Number(program.academic_department_id) ===
                          Number(department.academic_department_id)
                      )

                      if (!programs.length) return null

                      return (
                        <fieldset
                          className="fm-program-fieldset"
                          key={department.academic_department_id}
                        >
                          <legend>{department.department_name}</legend>

                          <div className="fm-program-options">
                            {programs.map((program) => (
                              <label
                                key={program.program_id}
                                className="fm-program-option"
                              >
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
                        </fieldset>
                      )
                    })}
                  </div>
                )}

                <small className="sm-field-hint">
                  {form.program_ids.length} program(s) selected.
                </small>
              </div>
            )}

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
                    : 'Create Account'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Faculty & Staff Directory Card */}
      <section aria-label="Faculty and Staff Directory" className="sm-card">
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
              placeholder="Search name, email or department..."
              aria-label="Search faculty and staff by name, email or department"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="sm-toolbar-right">
            <span className="sm-count-pill">
              <span className="material-symbols-outlined" aria-hidden="true">
                badge
              </span>
              <span>
                {faculty.length} {faculty.length === 1 ? 'Member' : 'Members'}
              </span>
            </span>

            <button
              type="button"
              className="sm-refresh-btn"
              aria-label="Refresh directory"
              title="Refresh"
              onClick={fetchFaculty}
              disabled={loading}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                refresh
              </span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="sm-state-box">
            <span className="sm-state-icon" aria-hidden="true">
              <span className="material-symbols-outlined">
                hourglass_empty
              </span>
            </span>
            <h3>Loading faculty and staff...</h3>
            <p>Syncing department roles and academic program assignments.</p>
          </div>
        ) : faculty.length === 0 ? (
          <div className="sm-state-box">
            <span className="sm-state-icon" aria-hidden="true">
              <span className="material-symbols-outlined">
                person_search
              </span>
            </span>
            <h3>No members found</h3>
            <p>
              {search.trim()
                ? 'No faculty or staff accounts match your search query. Try another name, email, or department.'
                : 'Add a faculty or staff member to get started.'}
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
            <table className="sm-table fm-table">
              <thead>
                <tr>
                  <th scope="col">Faculty / Staff</th>
                  <th scope="col">Service Department</th>
                  <th scope="col">Academic Programs</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="sm-th-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {faculty.map((member) => {
                  const isActive = Number(member.is_active) === 1
                  const isFaculty = Boolean(member.programs?.length)

                  return (
                    <tr key={member.user_id}>
                      <td>
                        <div className="sm-student-cell">
                          <span className="sm-student-name">{member.name}</span>
                          <span className="sm-student-email">{member.email}</span>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`fm-dept-pill ${
                            isFaculty
                              ? 'fm-dept-pill--faculty'
                              : 'fm-dept-pill--staff'
                          }`}
                        >
                          <span
                            className="material-symbols-outlined"
                            aria-hidden="true"
                          >
                            {isFaculty ? 'school' : 'badge'}
                          </span>
                          <span>
                            {isFaculty
                              ? 'Faculty / Teaching Staff'
                              : member.department_name || 'Not assigned'}
                          </span>
                        </span>
                      </td>

                      <td>
                        {isFaculty ? (
                          <div className="fm-program-list">
                            {member.programs.map((program) => (
                              <div
                                key={program.program_id}
                                className="fm-program-item"
                              >
                                <span className="fm-program-name">
                                  {program.program_name}
                                </span>
                                {program.academic_department_name && (
                                  <span className="sm-muted-cell">
                                    {program.academic_department_name}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="sm-muted-cell">Not assigned</span>
                        )}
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
                            onClick={() => openEditForm(member)}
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
                            onClick={() => toggleStatus(member)}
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
    </AdminLayout>
  )
}

export default FacultyManagement
