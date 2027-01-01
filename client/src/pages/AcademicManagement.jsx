import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AdminLayout from '../components/AdminLayout'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api/admin/academics'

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

function AcademicManagement() {
  const navigate = useNavigate()

  const [user] = useState(readStoredUser)
  const [departments, setDepartments] = useState([])
  const [programs, setPrograms] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toggling, setToggling] = useState(false)

  const [error, setError] = useState('')
  const [modalError, setModalError] = useState('')
  const [message, setMessage] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  // Department Modal
  const [deptModalOpen, setDeptModalOpen] = useState(false)
  const [editingDepartment, setEditingDepartment] = useState(null)
  const [departmentForm, setDepartmentForm] = useState({
    department_name: '',
    description: ''
  })

  // Program Modal
  const [progModalOpen, setProgModalOpen] = useState(false)
  const [editingProgram, setEditingProgram] = useState(null)
  const [programForm, setProgramForm] = useState({
    academic_department_id: '',
    program_name: '',
    program_code: '',
    description: ''
  })

  // View Details Modal
  const [viewTarget, setViewTarget] = useState(null)

  // Status Confirmation Dialog
  const [confirmTarget, setConfirmTarget] = useState(null)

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

  const fetchAcademicData = useCallback(async () => {
    const token = getToken()
    if (!token) return

    try {
      const response = await fetch(API, {
        headers: { Authorization: `Bearer ${token}` }
      })

      if (response.status === 401) {
        handleLogout()
        return
      }

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Failed to fetch academic data')
      }

      setDepartments(Array.isArray(data.departments) ? data.departments : [])
      setPrograms(Array.isArray(data.programs) ? data.programs : [])
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to load academic data.')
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
        const response = await fetch(API, {
          headers: { Authorization: `Bearer ${token}` }
        })
        if (response.status === 401) {
          if (!cancelled) handleLogout()
          return
        }
        const data = await response.json()
        if (!response.ok) {
          throw new Error(data.message || 'Failed to fetch academic data')
        }
        if (!cancelled) {
          setDepartments(Array.isArray(data.departments) ? data.departments : [])
          setPrograms(Array.isArray(data.programs) ? data.programs : [])
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load academic data.')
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

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return
      if (confirmTarget && !toggling) {
        setConfirmTarget(null)
      } else if (viewTarget) {
        setViewTarget(null)
      } else if (progModalOpen && !saving) {
        setProgModalOpen(false)
        setEditingProgram(null)
        setModalError('')
      } else if (deptModalOpen && !saving) {
        setDeptModalOpen(false)
        setEditingDepartment(null)
        setModalError('')
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [confirmTarget, toggling, viewTarget, progModalOpen, deptModalOpen, saving])

  // Statistics from actual DB records
  const stats = useMemo(() => {
    const totalDepts = departments.length
    const activeDepts = departments.filter(
      (d) => Number(d.is_active) === 1
    ).length
    const totalProgs = programs.length
    const activeProgs = programs.filter(
      (p) => Number(p.is_active) === 1
    ).length

    return { totalDepts, activeDepts, totalProgs, activeProgs }
  }, [departments, programs])

  const programCountByDept = useMemo(() => {
    const counts = new Map()
    programs.forEach((p) => {
      counts.set(
        p.academic_department_id,
        (counts.get(p.academic_department_id) || 0) + 1
      )
    })
    return counts
  }, [programs])

  const filteredDepartments = useMemo(() => {
    const q = search.trim().toLowerCase()

    return departments.filter((d) => {
      const matchSearch =
        !q ||
        d.department_name?.toLowerCase().includes(q) ||
        d.description?.toLowerCase().includes(q)

      const matchDept =
        departmentFilter === 'all' ||
        String(d.academic_department_id) === departmentFilter

      const isActive = Number(d.is_active) === 1
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && isActive) ||
        (statusFilter === 'inactive' && !isActive)

      return matchSearch && matchDept && matchStatus
    })
  }, [departments, search, departmentFilter, statusFilter])

  const filteredPrograms = useMemo(() => {
    const q = search.trim().toLowerCase()

    return programs.filter((p) => {
      const matchSearch =
        !q ||
        p.program_name?.toLowerCase().includes(q) ||
        p.program_code?.toLowerCase().includes(q) ||
        p.department_name?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q)

      const matchDept =
        departmentFilter === 'all' ||
        String(p.academic_department_id) === departmentFilter

      const isActive = Number(p.is_active) === 1
      const matchStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && isActive) ||
        (statusFilter === 'inactive' && !isActive)

      return matchSearch && matchDept && matchStatus
    })
  }, [programs, search, departmentFilter, statusFilter])

  const hasActiveFilters =
    search.trim() !== '' ||
    departmentFilter !== 'all' ||
    statusFilter !== 'all'

  const clearFilters = () => {
    setSearch('')
    setDepartmentFilter('all')
    setStatusFilter('all')
  }

  // Department modal handlers
  const openAddDepartment = () => {
    setEditingDepartment(null)
    setDepartmentForm({ department_name: '', description: '' })
    setModalError('')
    setDeptModalOpen(true)
  }

  const openEditDepartment = (dept) => {
    setEditingDepartment(dept)
    setDepartmentForm({
      department_name: dept.department_name || '',
      description: dept.description || ''
    })
    setModalError('')
    setDeptModalOpen(true)
  }

  const closeDeptModal = () => {
    if (saving) return
    setDeptModalOpen(false)
    setEditingDepartment(null)
    setModalError('')
  }

  const handleSaveDepartment = async (event) => {
    event.preventDefault()
    setModalError('')

    const name = departmentForm.department_name.trim()
    if (!name) {
      setModalError('Department name is required.')
      return
    }

    try {
      setSaving(true)
      setError('')

      const url = editingDepartment
        ? `${API}/departments/${editingDepartment.academic_department_id}`
        : `${API}/departments`

      const response = await fetch(url, {
        method: editingDepartment ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`
        },
        body: JSON.stringify({
          department_name: name,
          description: departmentForm.description.trim()
        })
      })

      if (response.status === 401) {
        handleLogout()
        return
      }

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Failed to save department')
      }

      setMessage(
        data.message ||
          `Department "${name}" ${editingDepartment ? 'updated' : 'created'} successfully.`
      )
      setDeptModalOpen(false)
      setEditingDepartment(null)
      await fetchAcademicData()
    } catch (err) {
      setModalError(err.message || 'Unable to save department.')
    } finally {
      setSaving(false)
    }
  }

  // Program modal handlers
  const activeDepartments = useMemo(
    () => departments.filter((d) => Number(d.is_active) === 1),
    [departments]
  )

  const openAddProgram = () => {
    setEditingProgram(null)
    setProgramForm({
      academic_department_id: activeDepartments[0]
        ? String(activeDepartments[0].academic_department_id)
        : '',
      program_name: '',
      program_code: '',
      description: ''
    })
    setModalError('')
    setProgModalOpen(true)
  }

  const openEditProgram = (prog) => {
    setEditingProgram(prog)
    setProgramForm({
      academic_department_id: String(prog.academic_department_id || ''),
      program_name: prog.program_name || '',
      program_code: prog.program_code || '',
      description: prog.description || ''
    })
    setModalError('')
    setProgModalOpen(true)
  }

  const closeProgModal = () => {
    if (saving) return
    setProgModalOpen(false)
    setEditingProgram(null)
    setModalError('')
  }

  const handleSaveProgram = async (event) => {
    event.preventDefault()
    setModalError('')

    const name = programForm.program_name.trim()
    const deptId = Number(programForm.academic_department_id)

    if (!name) {
      setModalError('Program name is required.')
      return
    }
    if (!Number.isInteger(deptId) || deptId <= 0) {
      setModalError('Please select an academic department.')
      return
    }

    try {
      setSaving(true)
      setError('')

      const url = editingProgram
        ? `${API}/programs/${editingProgram.program_id}`
        : `${API}/programs`

      const response = await fetch(url, {
        method: editingProgram ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`
        },
        body: JSON.stringify({
          academic_department_id: deptId,
          program_name: name,
          program_code: programForm.program_code.trim(),
          description: programForm.description.trim()
        })
      })

      if (response.status === 401) {
        handleLogout()
        return
      }

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Failed to save program')
      }

      setMessage(
        data.message ||
          `Program "${name}" ${editingProgram ? 'updated' : 'created'} successfully.`
      )
      setProgModalOpen(false)
      setEditingProgram(null)
      await fetchAcademicData()
    } catch (err) {
      setModalError(err.message || 'Unable to save program.')
    } finally {
      setSaving(false)
    }
  }

  // Status toggle confirmation
  const handleConfirmToggleStatus = async () => {
    if (!confirmTarget) return

    try {
      setToggling(true)
      setError('')
      setMessage('')

      const endpoint =
        confirmTarget.kind === 'department'
          ? `${API}/departments/${confirmTarget.id}/status`
          : `${API}/programs/${confirmTarget.id}/status`

      const response = await fetch(endpoint, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`
        },
        body: JSON.stringify({ is_active: confirmTarget.nextIsActive })
      })

      if (response.status === 401) {
        handleLogout()
        return
      }

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Failed to update status')
      }

      setMessage(
        data.message ||
          `${confirmTarget.name} marked as ${
            confirmTarget.nextIsActive ? 'Active' : 'Inactive'
          }.`
      )
      setConfirmTarget(null)
      await fetchAcademicData()
    } catch (err) {
      setError(err.message || 'Unable to update status.')
      setConfirmTarget(null)
    } finally {
      setToggling(false)
    }
  }

  if (!user) {
    return (
      <AdminLayout title="Academic Management">
        <div className="sm-state-box">
          <div className="sm-state-icon" aria-hidden="true">
            <span className="material-symbols-outlined">hourglass_empty</span>
          </div>
          <h3>Loading workspace...</h3>
        </div>
      </AdminLayout>
    )
  }

  return (
    <AdminLayout
      title="Academic Management"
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
            <h1>Academic Management</h1>
            <p>
              Manage academic departments and programs across the institution.
            </p>
          </div>

          <button
            type="button"
            className="sr-btn sr-btn--primary sm-add-btn"
            onClick={openAddDepartment}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              add
            </span>
            <span>Add Department</span>
          </button>
        </section>

        {/* Feedback Banners */}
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
                  aria-label="Dismiss success alert"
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
        <section
          aria-label="Academic Statistics"
          className="ad-stats-grid ad-stats-grid--4"
        >
          <article className="ad-stat-card">
            <div className="ad-stat-top">
              <span className="ad-stat-label">Total Departments</span>
              <span className="ad-stat-icon ad-stat-icon--accent" aria-hidden="true">
                <span className="material-symbols-outlined">account_balance</span>
              </span>
            </div>
            <strong className="ad-stat-value">{stats.totalDepts}</strong>
          </article>

          <article className="ad-stat-card">
            <div className="ad-stat-top">
              <span className="ad-stat-label">Total Programs</span>
              <span className="ad-stat-icon ad-stat-icon--accent" aria-hidden="true">
                <span className="material-symbols-outlined">menu_book</span>
              </span>
            </div>
            <strong className="ad-stat-value">{stats.totalProgs}</strong>
          </article>

          <article className="ad-stat-card">
            <div className="ad-stat-top">
              <span className="ad-stat-label">Active Departments</span>
              <span className="ad-stat-icon ad-stat-icon--success" aria-hidden="true">
                <span className="material-symbols-outlined">check_circle</span>
              </span>
            </div>
            <strong className="ad-stat-value">{stats.activeDepts}</strong>
          </article>

          <article className="ad-stat-card">
            <div className="ad-stat-top">
              <span className="ad-stat-label">Active Programs</span>
              <span className="ad-stat-icon ad-stat-icon--success" aria-hidden="true">
                <span className="material-symbols-outlined">school</span>
              </span>
            </div>
            <strong className="ad-stat-value">{stats.activeProgs}</strong>
          </article>
        </section>

        {/* Search and Filters */}
        <section aria-label="Search and Filters" className="rm-filter-card">
          <div className="am-filter-grid">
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
                aria-label="Search departments or programs"
                placeholder="Search departments or programs..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              aria-label="Filter by department"
              className="rm-filter-select"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
            >
              <option value="all">All Departments</option>
              {departments.map((d) => (
                <option
                  key={d.academic_department_id}
                  value={String(d.academic_department_id)}
                >
                  {d.department_name}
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
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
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

        {/* Section 1: Academic Departments */}
        <section aria-label="Department Management" className="sm-card">
          <div className="am-section-header">
            <div className="am-section-title">
              <h2>Academic Departments</h2>
              <p>Organize academic departments and oversee their active status.</p>
            </div>

            <button
              type="button"
              className="sr-btn sr-btn--secondary"
              onClick={openAddDepartment}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                add
              </span>
              <span>Add Department</span>
            </button>
          </div>

          {loading ? (
            <div className="sm-state-box">
              <div className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">hourglass_empty</span>
              </div>
              <h3>Loading academic departments...</h3>
            </div>
          ) : filteredDepartments.length === 0 ? (
            <div className="sm-state-box">
              <div className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">account_balance</span>
              </div>
              <h3>No academic departments found</h3>
              <p>
                {hasActiveFilters
                  ? 'Try adjusting your search or filter criteria.'
                  : 'Create your first academic department to organize programs.'}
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
                  onClick={openAddDepartment}
                >
                  + Add Department
                </button>
              )}
            </div>
          ) : (
            <div className="sm-table-wrap">
              <table className="sm-table">
                <thead>
                  <tr>
                    <th scope="col">Department Name</th>
                    <th scope="col">Description</th>
                    <th scope="col">Total Programs</th>
                    <th scope="col">Status</th>
                    <th scope="col">Created Date</th>
                    <th scope="col" className="sm-th-actions">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDepartments.map((dept) => {
                    const isActive = Number(dept.is_active) === 1
                    const progCount =
                      programCountByDept.get(dept.academic_department_id) || 0

                    return (
                      <tr key={dept.academic_department_id}>
                        <td className="sm-student-name">
                          {dept.department_name}
                        </td>
                        <td className="am-desc-cell">
                          {dept.description || '—'}
                        </td>
                        <td className="sm-mono-cell">{progCount}</td>
                        <td>
                          <span
                            className={`rm-status-pill ${
                              isActive
                                ? 'rm-status-pill--available'
                                : 'rm-status-pill--unavailable'
                            }`}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="sm-muted-cell">
                          {formatDate(dept.created_at)}
                        </td>
                        <td className="sm-td-actions">
                          <div className="rm-icon-actions">
                            <button
                              type="button"
                              className="rm-icon-btn"
                              aria-label={`View ${dept.department_name}`}
                              title="View Department"
                              onClick={() =>
                                setViewTarget({
                                  kind: 'department',
                                  item: dept,
                                  programCount: progCount
                                })
                              }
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
                              aria-label={`Edit ${dept.department_name}`}
                              title="Edit Department"
                              onClick={() => openEditDepartment(dept)}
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
                              className="rm-icon-btn"
                              aria-label={`${
                                isActive ? 'Deactivate' : 'Activate'
                              } ${dept.department_name}`}
                              title={isActive ? 'Deactivate' : 'Activate'}
                              onClick={() =>
                                setConfirmTarget({
                                  kind: 'department',
                                  id: dept.academic_department_id,
                                  name: dept.department_name,
                                  nextIsActive: isActive ? 0 : 1
                                })
                              }
                            >
                              <span
                                className="material-symbols-outlined"
                                aria-hidden="true"
                              >
                                {isActive ? 'block' : 'check_circle'}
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

        {/* Section 2: Academic Programs */}
        <section aria-label="Academic Programs" className="sm-card">
          <div className="am-section-header">
            <div className="am-section-title">
              <h2>Academic Programs</h2>
              <p>
                Manage degree programs, program codes, and department
                assignments.
              </p>
            </div>

            <button
              type="button"
              className="sr-btn sr-btn--primary"
              onClick={openAddProgram}
              disabled={activeDepartments.length === 0}
              title={
                activeDepartments.length === 0
                  ? 'Create and activate a department first'
                  : 'Add Program'
              }
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                add
              </span>
              <span>Add Program</span>
            </button>
          </div>

          {loading ? (
            <div className="sm-state-box">
              <div className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">hourglass_empty</span>
              </div>
              <h3>Loading academic programs...</h3>
            </div>
          ) : filteredPrograms.length === 0 ? (
            <div className="sm-state-box">
              <div className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">menu_book</span>
              </div>
              <h3>No academic programs found</h3>
              <p>
                {hasActiveFilters
                  ? 'Try adjusting your search or filter criteria.'
                  : activeDepartments.length === 0
                  ? 'Add an active academic department before creating programs.'
                  : 'Add your first academic program under a department.'}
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
                activeDepartments.length > 0 && (
                  <button
                    type="button"
                    className="sr-btn sr-btn--primary"
                    onClick={openAddProgram}
                  >
                    + Add Program
                  </button>
                )
              )}
            </div>
          ) : (
            <div className="sm-table-wrap">
              <table className="sm-table">
                <thead>
                  <tr>
                    <th scope="col">Program Name</th>
                    <th scope="col">Program Code</th>
                    <th scope="col">Department</th>
                    <th scope="col">Description</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="sm-th-actions">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPrograms.map((prog) => {
                    const isActive = Number(prog.is_active) === 1

                    return (
                      <tr key={prog.program_id}>
                        <td className="sm-student-name">{prog.program_name}</td>
                        <td className="sm-mono-cell">
                          {prog.program_code || '—'}
                        </td>
                        <td>{prog.department_name}</td>
                        <td className="am-desc-cell">
                          {prog.description || '—'}
                        </td>
                        <td>
                          <span
                            className={`rm-status-pill ${
                              isActive
                                ? 'rm-status-pill--available'
                                : 'rm-status-pill--unavailable'
                            }`}
                          >
                            {isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="sm-td-actions">
                          <div className="rm-icon-actions">
                            <button
                              type="button"
                              className="rm-icon-btn"
                              aria-label={`View ${prog.program_name}`}
                              title="View Program"
                              onClick={() =>
                                setViewTarget({ kind: 'program', item: prog })
                              }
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
                              aria-label={`Edit ${prog.program_name}`}
                              title="Edit Program"
                              onClick={() => openEditProgram(prog)}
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
                              className="rm-icon-btn"
                              aria-label={`${
                                isActive ? 'Deactivate' : 'Activate'
                              } ${prog.program_name}`}
                              title={isActive ? 'Deactivate' : 'Activate'}
                              onClick={() =>
                                setConfirmTarget({
                                  kind: 'program',
                                  id: prog.program_id,
                                  name: prog.program_name,
                                  nextIsActive: isActive ? 0 : 1
                                })
                              }
                            >
                              <span
                                className="material-symbols-outlined"
                                aria-hidden="true"
                              >
                                {isActive ? 'block' : 'check_circle'}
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

      {/* Add / Edit Department Modal */}
      {deptModalOpen && (
        <div
          className="rm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dept-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDeptModal()
          }}
        >
          <div className="rm-modal rm-modal--sm">
            <div className="rm-modal-header">
              <h2 id="dept-modal-title">
                {editingDepartment ? 'Edit Department' : 'Add Department'}
              </h2>
              <button
                type="button"
                className="rm-modal-close"
                aria-label="Close modal"
                onClick={closeDeptModal}
                disabled={saving}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleSaveDepartment} className="rm-modal-body">
              {modalError && (
                <div role="alert" className="sr-alert sr-alert--danger">
                  <span className="sr-alert-content">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      error
                    </span>
                    <span>{modalError}</span>
                  </span>
                </div>
              )}

              <div className="sm-field">
                <label htmlFor="dept-name-input">Department Name *</label>
                <input
                  id="dept-name-input"
                  type="text"
                  placeholder="e.g. Data Science & Analytics"
                  value={departmentForm.department_name}
                  onChange={(e) =>
                    setDepartmentForm((prev) => ({
                      ...prev,
                      department_name: e.target.value
                    }))
                  }
                  required
                />
              </div>

              <div className="sm-field">
                <label htmlFor="dept-desc-input">Description</label>
                <textarea
                  id="dept-desc-input"
                  rows="3"
                  className="rm-textarea"
                  placeholder="Brief overview of academic focus and degree tracks..."
                  value={departmentForm.description}
                  onChange={(e) =>
                    setDepartmentForm((prev) => ({
                      ...prev,
                      description: e.target.value
                    }))
                  }
                />
              </div>

              <div className="rm-modal-footer">
                <button
                  type="button"
                  className="sr-btn sr-btn--secondary"
                  onClick={closeDeptModal}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sr-btn sr-btn--primary"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Save Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Program Modal */}
      {progModalOpen && (
        <div
          className="rm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="prog-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeProgModal()
          }}
        >
          <div className="rm-modal">
            <div className="rm-modal-header">
              <h2 id="prog-modal-title">
                {editingProgram ? 'Edit Program' : 'Add Program'}
              </h2>
              <button
                type="button"
                className="rm-modal-close"
                aria-label="Close modal"
                onClick={closeProgModal}
                disabled={saving}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <form onSubmit={handleSaveProgram} className="rm-modal-body">
              {modalError && (
                <div role="alert" className="sr-alert sr-alert--danger">
                  <span className="sr-alert-content">
                    <span className="material-symbols-outlined" aria-hidden="true">
                      error
                    </span>
                    <span>{modalError}</span>
                  </span>
                </div>
              )}

              <div className="sm-field">
                <label htmlFor="prog-name-input">Program Name *</label>
                <input
                  id="prog-name-input"
                  type="text"
                  placeholder="e.g. Bachelor of Science in AI"
                  value={programForm.program_name}
                  onChange={(e) =>
                    setProgramForm((prev) => ({
                      ...prev,
                      program_name: e.target.value
                    }))
                  }
                  required
                />
              </div>

              <div className="sm-form-grid">
                <div className="sm-field">
                  <label htmlFor="prog-code-input">Program Code</label>
                  <input
                    id="prog-code-input"
                    type="text"
                    className="sm-input-mono"
                    placeholder="e.g. BSAI-101"
                    value={programForm.program_code}
                    onChange={(e) =>
                      setProgramForm((prev) => ({
                        ...prev,
                        program_code: e.target.value
                      }))
                    }
                  />
                </div>

                <div className="sm-field">
                  <label htmlFor="prog-dept-select">
                    Academic Department *
                  </label>
                  <select
                    id="prog-dept-select"
                    value={programForm.academic_department_id}
                    onChange={(e) =>
                      setProgramForm((prev) => ({
                        ...prev,
                        academic_department_id: e.target.value
                      }))
                    }
                    required
                  >
                    <option value="">Select Department</option>
                    {departments.map((d) => {
                      const isInactive = Number(d.is_active) !== 1
                      return (
                        <option
                          key={d.academic_department_id}
                          value={String(d.academic_department_id)}
                          disabled={!editingProgram && isInactive}
                        >
                          {d.department_name}
                          {isInactive ? ' (Inactive)' : ''}
                        </option>
                      )
                    })}
                  </select>
                </div>
              </div>

              <div className="sm-field">
                <label htmlFor="prog-desc-input">Description</label>
                <textarea
                  id="prog-desc-input"
                  rows="3"
                  className="rm-textarea"
                  placeholder="Program duration, curriculum focus, and degree outcomes..."
                  value={programForm.description}
                  onChange={(e) =>
                    setProgramForm((prev) => ({
                      ...prev,
                      description: e.target.value
                    }))
                  }
                />
              </div>

              <div className="rm-modal-footer">
                <button
                  type="button"
                  className="sr-btn sr-btn--secondary"
                  onClick={closeProgModal}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sr-btn sr-btn--primary"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Save Program'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Details Modal */}
      {viewTarget && (
        <div
          className="rm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewTarget(null)
          }}
        >
          <div className="rm-modal rm-modal--sm">
            <div className="rm-modal-header">
              <div>
                <span
                  className={`rm-status-pill ${
                    Number(viewTarget.item.is_active) === 1
                      ? 'rm-status-pill--available'
                      : 'rm-status-pill--unavailable'
                  }`}
                  style={{ marginBottom: '6px' }}
                >
                  {Number(viewTarget.item.is_active) === 1
                    ? 'Active'
                    : 'Inactive'}
                </span>
                <h2 id="view-modal-title">
                  {viewTarget.kind === 'department'
                    ? viewTarget.item.department_name
                    : viewTarget.item.program_name}
                </h2>
              </div>

              <button
                type="button"
                className="rm-modal-close"
                aria-label="Close details"
                onClick={() => setViewTarget(null)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="rm-modal-body">
              <p className="rm-details-desc">
                {viewTarget.item.description || 'No description provided.'}
              </p>

              {viewTarget.kind === 'department' ? (
                <>
                  <div className="am-view-row">
                    <span className="am-view-label">Total Programs</span>
                    <span className="am-view-value sm-mono-cell">
                      {viewTarget.programCount ?? 0}
                    </span>
                  </div>
                  <div className="am-view-row">
                    <span className="am-view-label">Created Date</span>
                    <span className="am-view-value">
                      {formatDate(viewTarget.item.created_at)}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div className="am-view-row">
                    <span className="am-view-label">Program Code</span>
                    <span className="am-view-value sm-mono-cell">
                      {viewTarget.item.program_code || '—'}
                    </span>
                  </div>
                  <div className="am-view-row">
                    <span className="am-view-label">Department</span>
                    <span className="am-view-value">
                      {viewTarget.item.department_name || '—'}
                    </span>
                  </div>
                  <div className="am-view-row">
                    <span className="am-view-label">Created Date</span>
                    <span className="am-view-value">
                      {formatDate(viewTarget.item.created_at)}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Status Toggle Confirmation Dialog */}
      {confirmTarget && (
        <div
          className="rm-modal-backdrop"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !toggling) {
              setConfirmTarget(null)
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
                  className="sm-card-icon"
                  style={{ width: '40px', height: '40px', flexShrink: 0 }}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">
                    published_with_changes
                  </span>
                </span>
                <div>
                  <h2
                    id="confirm-modal-title"
                    style={{
                      margin: '0 0 6px',
                      fontSize: '18px',
                      fontFamily: '"Red Hat Display", sans-serif'
                    }}
                  >
                    Confirm Status Change
                  </h2>
                  <p className="rm-details-desc">
                    Are you sure you want to set{' '}
                    <strong>{confirmTarget.name}</strong> to{' '}
                    <strong>
                      {confirmTarget.nextIsActive ? 'Active' : 'Inactive'}
                    </strong>
                    ?
                  </p>
                </div>
              </div>
            </div>

            <div className="rm-modal-footer">
              <button
                type="button"
                className="sr-btn sr-btn--secondary"
                onClick={() => setConfirmTarget(null)}
                disabled={toggling}
              >
                Cancel
              </button>
              <button
                type="button"
                className="sr-btn sr-btn--primary"
                onClick={handleConfirmToggleStatus}
                disabled={toggling}
              >
                {toggling ? 'Updating...' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  )
}

export default AcademicManagement
