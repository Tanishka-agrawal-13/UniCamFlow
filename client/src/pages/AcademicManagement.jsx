
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api/admin/academics'

function AcademicManagement() {
  const navigate = useNavigate()

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const [departments, setDepartments] = useState([])
  const [programs, setPrograms] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [activeTab, setActiveTab] = useState('departments')

  const [departmentForm, setDepartmentForm] = useState({
    department_name: '',
    description: ''
  })

  const [programForm, setProgramForm] = useState({
    academic_department_id: '',
    program_name: '',
    program_code: '',
    description: ''
  })

  const [editingDepartment, setEditingDepartment] = useState(null)
  const [editingProgram, setEditingProgram] = useState(null)

  const fetchAcademicData = useCallback(async () => {
    try {
      setError('')

      const response = await fetch(API, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to fetch academic data')
      }

      setDepartments(data.departments || [])
      setPrograms(data.programs || [])
    } catch (err) {
      setError(err.message || 'Unable to load academic data')
    } finally {
      setLoading(false)
    }
  }, [token])

 useEffect(() => {
  if (!token) {
    navigate('/login')
    return
  }

  const loadData = async () => {
    await fetchAcademicData()
  }

  loadData()
}, [token, navigate, fetchAcademicData])

  const resetDepartmentForm = () => {
    setDepartmentForm({
      department_name: '',
      description: ''
    })
    setEditingDepartment(null)
  }

  const resetProgramForm = () => {
    setProgramForm({
      academic_department_id: '',
      program_name: '',
      program_code: '',
      description: ''
    })
    setEditingProgram(null)
  }

  const saveDepartment = async (e) => {
    e.preventDefault()

    try {
      setSaving(true)
      setError('')
      setMessage('')

      const url = editingDepartment
        ? `${API}/departments/${editingDepartment}`
        : `${API}/departments`

      const response = await fetch(url, {
        method: editingDepartment ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(departmentForm)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to save department')
      }

      setMessage(data.message)
      resetDepartmentForm()
      await fetchAcademicData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const saveProgram = async (e) => {
    e.preventDefault()

    try {
      setSaving(true)
      setError('')
      setMessage('')

      const url = editingProgram
        ? `${API}/programs/${editingProgram}`
        : `${API}/programs`

      const response = await fetch(url, {
        method: editingProgram ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(programForm)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to save program')
      }

      setMessage(data.message)
      resetProgramForm()
      await fetchAcademicData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const editDepartment = (department) => {
    setEditingDepartment(department.academic_department_id)

    setDepartmentForm({
      department_name: department.department_name,
      description: department.description || ''
    })

    setMessage('')
    setError('')
    setActiveTab('departments')
  }

  const editProgram = (program) => {
    setEditingProgram(program.program_id)

    setProgramForm({
      academic_department_id: String(program.academic_department_id),
      program_name: program.program_name,
      program_code: program.program_code || '',
      description: program.description || ''
    })

    setMessage('')
    setError('')
    setActiveTab('programs')
  }

  const updateStatus = async (type, id, currentStatus) => {
    const action = currentStatus ? 'deactivate' : 'activate'

    if (!window.confirm(`Are you sure you want to ${action} this ${type}?`)) {
      return
    }

    try {
      setError('')
      setMessage('')

      const response = await fetch(
        `${API}/${type}s/${id}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            is_active: currentStatus ? 0 : 1
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to update status')
      }

      setMessage(data.message)
      await fetchAcademicData()
    } catch (err) {
      setError(err.message)
    }
  }

  const filteredDepartments = useMemo(() => {
    const value = search.trim().toLowerCase()

    return departments.filter((department) =>
      department.department_name.toLowerCase().includes(value)
    )
  }, [departments, search])

  const filteredPrograms = useMemo(() => {
    const value = search.trim().toLowerCase()

    return programs.filter((program) =>
      `${program.program_name} ${program.program_code || ''} ${program.department_name}`
        .toLowerCase()
        .includes(value)
    )
  }, [programs, search])

  const activeDepartments = departments.filter(
    (department) =>
      Number(department.is_active) === 1
  )

  if (loading) {
    return (
      <div className="admin-page">
        <p>Loading academic management...</p>
      </div>
    )
  }

  return (
    <div className="admin-page academic-management">
      <div className="admin-header">
        <div>
          <h1>Academic Management</h1>
          <p>Manage academic departments and programs.</p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="secondary-btn"
        >
          Back to Dashboard
        </button>
      </div>

      <div className="admin-stats-grid">
        <div className="admin-stat-card">
          <h3>Total Departments</h3>
          <h2>{departments.length}</h2>
        </div>

        <div className="admin-stat-card">
          <h3>Active Departments</h3>
          <h2>
            {departments.filter(
              (item) => Number(item.is_active) === 1
            ).length}
          </h2>
        </div>

        <div className="admin-stat-card">
          <h3>Total Programs</h3>
          <h2>{programs.length}</h2>
        </div>

        <div className="admin-stat-card">
          <h3>Active Programs</h3>
          <h2>
            {programs.filter(
              (item) => Number(item.is_active) === 1
            ).length}
          </h2>
        </div>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {message && (
        <div className="success-message">
          {message}
        </div>
      )}

      <div className="admin-tabs">
        <button
          type="button"
          className={activeTab === 'departments' ? 'active' : ''}
          onClick={() => {
            setActiveTab('departments')
            setSearch('')
            setError('')
            setMessage('')
          }}
        >
          Academic Departments
        </button>

        <button
          type="button"
          className={activeTab === 'programs' ? 'active' : ''}
          onClick={() => {
            setActiveTab('programs')
            setSearch('')
            setError('')
            setMessage('')
          }}
        >
          Programs
        </button>
      </div>

      {activeTab === 'departments' && (
        <section className="admin-section">
          <h2>
            {editingDepartment ? 'Edit Department' : 'Add Academic Department'}
          </h2>

          <form onSubmit={saveDepartment} className="admin-form">
            <div className="form-group">
              <label>Department Name *</label>
              <input
                type="text"
                value={departmentForm.department_name}
                onChange={(e) =>
                  setDepartmentForm({
                    ...departmentForm,
                    department_name: e.target.value
                  })
                }
                placeholder="e.g. Computer Science"
                required
              />
            </div>

            <div className="form-group">
              <label>Description</label>
              <textarea
                value={departmentForm.description}
                onChange={(e) =>
                  setDepartmentForm({
                    ...departmentForm,
                    description: e.target.value
                  })
                }
                placeholder="Enter department description"
                rows="3"
              />
            </div>

            <div className="form-actions">
              <button type="submit" disabled={saving}>
                {saving
                  ? 'Saving...'
                  : editingDepartment
                    ? 'Update Department'
                    : 'Add Department'}
              </button>

              {editingDepartment && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={resetDepartmentForm}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="admin-list-header">
            <h2>Academic Departments</h2>

            <input
              type="search"
              placeholder="Search departments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Description</th>
                  <th>Programs</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredDepartments.map((department) => (
                  <tr key={department.academic_department_id}>
                    <td>{department.department_name}</td>
                    <td>{department.description || '—'}</td>
                    <td>
                      {programs.filter(
                        (program) =>
                          program.academic_department_id ===
                          department.academic_department_id
                      ).length}
                    </td>
                    <td>
                      <span className={
                        Number(department.is_active)
                          ? 'status-active'
                          : 'status-inactive'
                      }>
                        {Number(department.is_active)
                          ? 'Active'
                          : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          onClick={() => editDepartment(department)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() =>
                            updateStatus(
                              'department',
                              department.academic_department_id,
                              Number(department.is_active)
                            )
                          }
                        >
                          {Number(department.is_active)
                            ? 'Deactivate'
                            : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredDepartments.length === 0 && (
                  <tr>
                    <td colSpan="5">No departments found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'programs' && (
        <section className="admin-section">
          <h2>
            {editingProgram ? 'Edit Program' : 'Add Academic Program'}
          </h2>

          <form onSubmit={saveProgram} className="admin-form">
            <div className="form-group">
              <label>Academic Department *</label>

              <select
                value={programForm.academic_department_id}
                onChange={(e) =>
                  setProgramForm({
                    ...programForm,
                    academic_department_id: e.target.value
                  })
                }
                required
              >
                <option value="">Select Department</option>

                {activeDepartments.map((department) => (
                  <option
                    key={department.academic_department_id}
                    value={department.academic_department_id}
                  >
                    {department.department_name}
                  </option>
                ))}
              </select>

              {activeDepartments.length === 0 && (
                <small>Add or activate a department first.</small>
              )}
            </div>

            <div className="form-group">
              <label>Program Name *</label>
              <input
                type="text"
                value={programForm.program_name}
                onChange={(e) =>
                  setProgramForm({
                    ...programForm,
                    program_name: e.target.value
                  })
                }
                placeholder="e.g. Bachelor of Computer Applications"
                required
              />
            </div>

            <div className="form-group">
              <label>Program Code</label>
              <input
                type="text"
                value={programForm.program_code}
                onChange={(e) =>
                  setProgramForm({
                    ...programForm,
                    program_code: e.target.value
                  })
                }
                placeholder="e.g. BCA"
              />
            </div>

            <div className="form-group">
              <label>Description</label>
              <textarea
                value={programForm.description}
                onChange={(e) =>
                  setProgramForm({
                    ...programForm,
                    description: e.target.value
                  })
                }
                placeholder="Enter program description"
                rows="3"
              />
            </div>

            <div className="form-actions">
              <button
                type="submit"
                disabled={saving || activeDepartments.length === 0}
              >
                {saving
                  ? 'Saving...'
                  : editingProgram
                    ? 'Update Program'
                    : 'Add Program'}
              </button>

              {editingProgram && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={resetProgramForm}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="admin-list-header">
            <h2>Academic Programs</h2>

            <input
              type="search"
              placeholder="Search programs..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Program</th>
                  <th>Code</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredPrograms.map((program) => (
                  <tr key={program.program_id}>
                    <td>{program.program_name}</td>
                    <td>{program.program_code || '—'}</td>
                    <td>{program.department_name}</td>
                    <td>
                      <span className={
                        Number(program.is_active)
                          ? 'status-active'
                          : 'status-inactive'
                      }>
                        {Number(program.is_active)
                          ? 'Active'
                          : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          onClick={() => editProgram(program)}
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() =>
                            updateStatus(
                              'program',
                              program.program_id,
                              Number(program.is_active)
                            )
                          }
                        >
                          {Number(program.is_active)
                            ? 'Deactivate'
                            : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}

                {filteredPrograms.length === 0 && (
                  <tr>
                    <td colSpan="5">No programs found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  )
}

export default AcademicManagement
