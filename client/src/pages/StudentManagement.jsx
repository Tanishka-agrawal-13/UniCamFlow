
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import '../AdminPanel.css'

const API = 'http://localhost:5000/api'

function StudentManagement() {
  const navigate = useNavigate()
  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const [students, setStudents] = useState([])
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
    student_id: '',
    department_id: '',
    password: ''
  }

  const [form, setForm] = useState(emptyForm)

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  }

  const fetchStudents = async () => {
    try {
      setLoading(true)
      const response = await fetch(
        `${API}/admin/students?search=${encodeURIComponent(search)}`,
        { headers }
      )
      const data = await response.json()

      if (!response.ok) throw new Error(data.message)

      setStudents(data.students || [])
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to load students')
    } finally {
      setLoading(false)
    }
  }

  const fetchDepartments = async () => {
    try {
      const response = await fetch(
        `${API}/service-requests/departments`,
        { headers }
      )
      const data = await response.json()
      if (response.ok) setDepartments(data.departments || [])
    } catch (err) {
      console.error('Departments error:', err)
    }
  }

  useEffect(() => {
    fetchDepartments()
  }, [])

  useEffect(() => {
    fetchStudents()
  }, [search])

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    })
  }

  const openAddForm = () => {
    setEditingId(null)
    setForm(emptyForm)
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
      department_id: student.department_id || '',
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
        ? `${API}/admin/students/${editingId}`
        : `${API}/admin/students`

      const body = {
        name: form.name,
        email: form.email,
        student_id: form.student_id,
        department_id: form.department_id || null
      }

      if (!editingId) body.password = form.password

      const response = await fetch(url, {
        method: editingId ? 'PUT' : 'POST',
        headers,
        body: JSON.stringify(body)
      })

      const data = await response.json()

      if (!response.ok) throw new Error(data.message)

      setMessage(data.message)
      setShowForm(false)
      setForm(emptyForm)
      await fetchStudents()
    } catch (err) {
      setError(err.message || 'Unable to save student')
    } finally {
      setSaving(false)
    }
  }

  const toggleStatus = async (student) => {
    const nextStatus = Number(student.is_active) === 1 ? 0 : 1

    const confirmed = window.confirm(
      `${nextStatus ? 'Activate' : 'Deactivate'} ${student.name}'s account?`
    )

    if (!confirmed) return

    try {
      const response = await fetch(
        `${API}/admin/students/${student.user_id}/status`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ is_active: nextStatus })
        }
      )

      const data = await response.json()
      if (!response.ok) throw new Error(data.message)

      setMessage(data.message)
      await fetchStudents()
    } catch (err) {
      setError(err.message || 'Unable to update student status')
    }
  }

  return (
    <div className="admin-page">
      <nav className="admin-page-navbar">
        <button className="admin-back-btn" onClick={() => navigate('/dashboard')}>
          ← Dashboard
        </button>
        <h2>Student Management</h2>
        <button className="admin-primary-btn" onClick={openAddForm}>
          + Add Student
        </button>
      </nav>

      <main className="admin-page-content">
        <div className="admin-page-heading">
          <div>
            <p className="dashboard-eyebrow">ADMINISTRATION</p>
            <h1>Students</h1>
            <p>View and manage student accounts in your institution.</p>
          </div>
        </div>

        {message && <p className="admin-success">{message}</p>}
        {error && <p className="admin-error">{error}</p>}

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
                  <small>At least 8 characters. Share securely with the student.</small>
                </label>
              )}
            </div>

            <div className="admin-form-actions">
              <button type="submit" disabled={saving} className="admin-primary-btn">
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Student'}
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
                <th>Department</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="5">Loading students...</td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan="5">No students found.</td></tr>
              ) : students.map((student) => (
                <tr key={student.user_id}>
                  <td>
                    <strong>{student.name}</strong>
                    <small className="admin-table-subtext">{student.email}</small>
                  </td>
                  <td>{student.student_id || '—'}</td>
                  <td>{student.department_name || 'Not assigned'}</td>
                  <td>
                    <span className={
                      Number(student.is_active) === 1
                        ? 'admin-status active'
                        : 'admin-status inactive'
                    }>
                      {Number(student.is_active) === 1 ? 'Active' : 'Inactive'}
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
                      {Number(student.is_active) === 1 ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  )
}

export default StudentManagement
