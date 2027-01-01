import { useEffect, useMemo, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api'

function formatStatusLabel(value) {
  if (!value) return '—'
  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function getStatusTone(status) {
  switch (String(status || '').toLowerCase()) {
    case 'submitted':
      return 'pending'
    case 'assigned':
      return 'accent'
    case 'in_progress':
      return 'progress'
    case 'resolved':
      return 'resolved'
    case 'rejected':
      return 'rejected'
    default:
      return 'neutral'
  }
}

function getPriorityTone(priority) {
  switch (String(priority || '').toLowerCase()) {
    case 'high':
    case 'urgent':
      return 'rejected'
    case 'medium':
      return 'pending'
    case 'low':
      return 'resolved'
    default:
      return 'neutral'
  }
}

function AdminServiceRequests() {
  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const headers = useMemo(() => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  }), [token])

  const [requests, setRequests] = useState([])
  const [selected, setSelected] = useState(null)
  const [updates, setUpdates] = useState([])
  const [status, setStatus] = useState('')
  const [remarks, setRemarks] = useState('')
  const [filter, setFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const handleFilterChange = (nextFilter) => {
    setLoading(true)
    setFilter(nextFilter)
  }

  const handleRefresh = () => {
    setLoading(true)
    setReloadKey((k) => k + 1)
  }

  useEffect(() => {
    let cancelled = false

    const loadRequests = async () => {
      try {
        const url = filter
          ? `${API}/admin/service-requests?status=${encodeURIComponent(filter)}`
          : `${API}/admin/service-requests`

        const response = await fetch(url, { headers })
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load requests')
        }

        if (!cancelled) {
          setRequests(data.requests || [])
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load requests')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadRequests()

    return () => {
      cancelled = true
    }
  }, [filter, reloadKey, headers])

  const openRequest = async (id) => {
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${API}/admin/service-requests/${id}`,
        { headers }
      )
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load request details')
      }

      setSelected(data.request)
      setUpdates(data.updates || [])
      setStatus(data.request.status)
      setRemarks('')
    } catch (err) {
      setError(err.message || 'Unable to load request details')
    }
  }

  const saveUpdate = async (e) => {
    e.preventDefault()
    if (!selected) return

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${API}/admin/service-requests/${selected.request_id}`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ status, remarks })
        }
      )

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Unable to update request')
      }

      setMessage(data.message || 'Service request updated successfully')
      setRemarks('')

      const detailRes = await fetch(
        `${API}/admin/service-requests/${selected.request_id}`,
        { headers }
      )
      const detailData = await detailRes.json()
      if (detailRes.ok && detailData.request) {
        setSelected(detailData.request)
        setUpdates(detailData.updates || [])
        setStatus(detailData.request.status)
      }

      setReloadKey((k) => k + 1)
    } catch (err) {
      setError(err.message || 'Unable to update request')
    } finally {
      setSaving(false)
    }
  }

  const isClosed =
    selected && ['resolved', 'rejected'].includes(selected.status)

  return (
    <AdminLayout title="Service Request Management">
      {/* Page Header */}
      <section aria-label="Page Header" className="sm-page-header">
        <div className="sm-page-heading">
          <span className="ad-eyebrow-pill fm-eyebrow">
            <span className="material-symbols-outlined" aria-hidden="true">
              admin_panel_settings
            </span>
            <span>Administration</span>
          </span>
          <h1>Service Requests</h1>
          <p>Review student requests and update their progress.</p>
        </div>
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

      {/* Filter & Count Toolbar */}
      <section aria-label="Request Filters" className="asr-toolbar-card">
        <div className="asr-filter-group">
          <label htmlFor="asr-status-filter" className="asr-filter-label">
            <span className="material-symbols-outlined" aria-hidden="true">
              filter_list
            </span>
            <span>Status</span>
          </label>
          <select
            id="asr-status-filter"
            className="asr-filter-select"
            value={filter}
            onChange={(e) => handleFilterChange(e.target.value)}
          >
            <option value="">All Requests</option>
            <option value="submitted">Submitted</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="sm-toolbar-right">
          <span className="sm-count-pill">
            <span className="material-symbols-outlined" aria-hidden="true">
              assignment
            </span>
            <span>
              {requests.length} {requests.length === 1 ? 'Request' : 'Requests'}
            </span>
          </span>

          <button
            type="button"
            className="sm-refresh-btn"
            aria-label="Refresh requests"
            title="Refresh requests"
            onClick={handleRefresh}
            disabled={loading}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              refresh
            </span>
          </button>
        </div>
      </section>

      {/* Split Workspace: Table + Details Panel */}
      <section
        aria-label="Service Requests Workspace"
        className={`asr-workspace${selected ? ' asr-workspace--split' : ''}`}
      >
        {/* Left: Requests Table */}
        <div className="sm-card asr-table-card">
          {loading ? (
            <div className="sm-state-box">
              <span className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">
                  hourglass_empty
                </span>
              </span>
              <h3>Loading service requests...</h3>
              <p>Fetching student requests and current statuses.</p>
            </div>
          ) : requests.length === 0 ? (
            <div className="sm-state-box">
              <span className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">inbox</span>
              </span>
              <h3>No requests found</h3>
              <p>
                {filter
                  ? 'No student service requests match the selected status filter.'
                  : 'There are no service requests to review right now.'}
              </p>
              {filter && (
                <button
                  type="button"
                  className="sm-clear-search-btn"
                  onClick={() => handleFilterChange('')}
                >
                  Show All Requests
                </button>
              )}
            </div>
          ) : (
            <div className="sm-table-wrap">
              <table className="sm-table asr-table">
                <thead>
                  <tr>
                    <th scope="col">Request</th>
                    <th scope="col">Student</th>
                    <th scope="col">Priority</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="sm-th-actions">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => {
                    const isSelected =
                      selected?.request_id === request.request_id
                    return (
                      <tr
                        key={request.request_id}
                        className={isSelected ? 'asr-row--selected' : ''}
                      >
                        <td>
                          <div className="asr-request-cell">
                            <div className="asr-request-title-row">
                              <span className="asr-id-code">
                                #{request.request_id}
                              </span>
                              <span className="sm-student-name">
                                {request.subject}
                              </span>
                            </div>
                            <span className="sm-muted-cell">
                              {request.department_name} · {request.category_name}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className="asr-student-name">
                            {request.student_name}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`asr-badge asr-badge--${getPriorityTone(
                              request.priority
                            )}`}
                          >
                            {formatStatusLabel(request.priority)}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`asr-badge asr-badge--${getStatusTone(
                              request.status
                            )}`}
                          >
                            {formatStatusLabel(request.status)}
                          </span>
                        </td>
                        <td className="sm-td-actions">
                          <button
                            type="button"
                            className={`asr-review-btn${
                              isSelected ? ' asr-review-btn--active' : ''
                            }`}
                            onClick={() => openRequest(request.request_id)}
                          >
                            <span
                              className="material-symbols-outlined"
                              aria-hidden="true"
                            >
                              rate_review
                            </span>
                            <span>Review</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Request Details Panel */}
        {selected && (
          <aside
            aria-label="Request Details"
            className="sm-card asr-details-panel"
          >
            <div className="asr-details-header">
              <div className="asr-details-heading">
                <div className="asr-details-badges">
                  <span className="asr-id-code">#{selected.request_id}</span>
                  <span
                    className={`asr-badge asr-badge--${getStatusTone(
                      selected.status
                    )}`}
                  >
                    {formatStatusLabel(selected.status)}
                  </span>
                  <span
                    className={`asr-badge asr-badge--${getPriorityTone(
                      selected.priority
                    )}`}
                  >
                    {formatStatusLabel(selected.priority)}
                  </span>
                </div>
                <h2>{selected.subject}</h2>
              </div>

              <button
                type="button"
                className="asr-close-btn"
                aria-label="Close request details"
                onClick={() => setSelected(null)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="asr-details-body">
              {/* Request Information Card */}
              <section
                aria-label="Request Information"
                className="asr-info-card"
              >
                <div className="asr-info-desc">
                  <span className="asr-section-label">Description</span>
                  <p>{selected.description}</p>
                </div>

                <dl className="asr-meta-grid">
                  <div>
                    <dt>Student Name</dt>
                    <dd>{selected.student_name}</dd>
                  </div>
                  <div>
                    <dt>Student ID</dt>
                    <dd className="sm-mono-cell">
                      {selected.enrollment_id || '—'}
                    </dd>
                  </div>
                  <div className="asr-meta-full">
                    <dt>Student Email</dt>
                    <dd className="asr-break-all">{selected.student_email}</dd>
                  </div>
                  <div>
                    <dt>Department</dt>
                    <dd>{selected.department_name}</dd>
                  </div>
                  <div>
                    <dt>Category</dt>
                    <dd>{selected.category_name}</dd>
                  </div>
                  <div className="asr-meta-full">
                    <dt>Submitted Date &amp; Time</dt>
                    <dd>
                      {selected.created_at
                        ? new Date(selected.created_at).toLocaleString()
                        : '—'}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Request History / Vertical Timeline */}
              <section
                aria-label="Request History"
                className="asr-history-section"
              >
                <div className="asr-history-head">
                  <h3>Request History</h3>
                  <span className="asr-history-count">
                    {updates.length} {updates.length === 1 ? 'Update' : 'Updates'}
                  </span>
                </div>

                {updates.length === 0 ? (
                  <div className="asr-history-empty">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      history
                    </span>
                    <span>No updates recorded yet.</span>
                  </div>
                ) : (
                  <ol className="asr-timeline">
                    {updates.map((update) => (
                      <li className="asr-timeline-item" key={update.update_id}>
                        <span
                          className={`asr-timeline-dot asr-timeline-dot--${getStatusTone(
                            update.status
                          )}`}
                          aria-hidden="true"
                        />
                        <div className="asr-timeline-content">
                          <div className="asr-timeline-top">
                            <span
                              className={`asr-badge asr-badge--${getStatusTone(
                                update.status
                              )}`}
                            >
                              {formatStatusLabel(update.status)}
                            </span>
                            <small>
                              {update.updated_by} ·{' '}
                              {new Date(update.created_at).toLocaleString()}
                            </small>
                          </div>
                          {update.remarks && <p>{update.remarks}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              {/* Update Form or Closed State */}
              {isClosed ? (
                <section aria-label="Request Closed" className="asr-closed-card">
                  <span className="asr-closed-icon" aria-hidden="true">
                    <span className="material-symbols-outlined">lock</span>
                  </span>
                  <div>
                    <h3>Closed</h3>
                    <p>
                      This request has been{' '}
                      <strong>{formatStatusLabel(selected.status)}</strong>. No
                      further updates are allowed.
                    </p>
                  </div>
                </section>
              ) : (
                <section
                  aria-label="Update Request Status"
                  className="asr-update-section"
                >
                  <h3>Update Status</h3>
                  <form onSubmit={saveUpdate} className="asr-update-form">
                    <div className="sm-field">
                      <label htmlFor="asr-update-status">Status</label>
                      <select
                        id="asr-update-status"
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                      >
                        <option value="submitted">Submitted</option>
                        <option value="assigned">Assigned</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>

                    <div className="sm-field">
                      <label htmlFor="asr-update-remarks">
                        Remarks / Update
                      </label>
                      <textarea
                        id="asr-update-remarks"
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                        placeholder="Add an update for the request history..."
                        rows={3}
                      />
                    </div>

                    <button
                      type="submit"
                      className="sr-btn sr-btn--primary asr-save-btn"
                      disabled={saving}
                    >
                      <span
                        className="material-symbols-outlined"
                        aria-hidden="true"
                      >
                        save
                      </span>
                      <span>{saving ? 'Saving...' : 'Save Update'}</span>
                    </button>
                  </form>
                </section>
              )}
            </div>
          </aside>
        )}
      </section>
    </AdminLayout>
  )
}

export default AdminServiceRequests
