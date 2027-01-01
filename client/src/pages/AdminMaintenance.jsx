import { useEffect, useMemo, useState } from 'react'
import AdminLayout from '../components/AdminLayout'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api'

function formatLabel(value) {
  if (!value) return '—'
  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function getStatusTone(status) {
  switch (String(status || '').toLowerCase()) {
    case 'reported':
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

function AdminMaintenance() {
  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const headers = useMemo(() => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  }), [token])

  const [tickets, setTickets] = useState([])
  const [staff, setStaff] = useState([])
  const [selected, setSelected] = useState(null)
  const [filter, setFilter] = useState('')
  const [status, setStatus] = useState('')
  const [assignedTo, setAssignedTo] = useState('')
  const [resolutionNotes, setResolutionNotes] = useState('')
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

    const loadTickets = async () => {
      try {
        const url = filter
          ? `${API}/admin/maintenance?status=${encodeURIComponent(filter)}`
          : `${API}/admin/maintenance`

        const response = await fetch(url, { headers })
        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load tickets')
        }

        const ticketList = data.tickets || []

        if (!cancelled) {
          setTickets(ticketList)
          setError('')
          setSelected((prev) => {
            if (!prev) return null
            const updated = ticketList.find(
              (t) => t.ticket_id === prev.ticket_id
            )
            return updated || null
          })
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to load maintenance tickets')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadTickets()

    return () => {
      cancelled = true
    }
  }, [filter, reloadKey, headers])

  useEffect(() => {
    let cancelled = false

    const loadStaff = async () => {
      try {
        const response = await fetch(
          `${API}/admin/maintenance/staff`,
          { headers }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load staff')
        }

        if (!cancelled) {
          setStaff(data.staff || [])
        }
      } catch (err) {
        console.error('Staff fetch error:', err)
      }
    }

    loadStaff()

    return () => {
      cancelled = true
    }
  }, [headers])

  const openTicket = (ticket) => {
    setSelected(ticket)
    setStatus(ticket.status)
    setAssignedTo(ticket.assigned_to || '')
    setResolutionNotes('')
    setMessage('')
    setError('')
  }

  const saveUpdate = async (e) => {
    e.preventDefault()

    if (!selected) return

    setSaving(true)
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${API}/admin/maintenance/${selected.ticket_id}`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            status,
            assigned_to: assignedTo || null,
            resolution_notes: resolutionNotes
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to update ticket')
      }

      setMessage(data.message || 'Maintenance ticket updated successfully')
      setResolutionNotes('')

      const listUrl = filter
        ? `${API}/admin/maintenance?status=${encodeURIComponent(filter)}`
        : `${API}/admin/maintenance`
      const listRes = await fetch(listUrl, { headers })
      const listData = await listRes.json()

      if (listRes.ok && Array.isArray(listData.tickets)) {
        setTickets(listData.tickets)
        const refreshed = listData.tickets.find(
          (ticket) => ticket.ticket_id === selected.ticket_id
        )
        if (refreshed) {
          setSelected(refreshed)
          setStatus(refreshed.status)
          setAssignedTo(refreshed.assigned_to || '')
        } else {
          setSelected(null)
        }
      } else {
        setReloadKey((k) => k + 1)
      }
    } catch (err) {
      setError(err.message || 'Unable to update maintenance ticket')
    } finally {
      setSaving(false)
    }
  }

  const isClosed =
    selected && ['resolved', 'rejected'].includes(selected.status)

  return (
    <AdminLayout title="Maintenance Management">
      {/* Page Header */}
      <section aria-label="Page Header" className="sm-page-header">
        <div className="sm-page-heading">
          <span className="ad-eyebrow-pill fm-eyebrow">
            <span className="material-symbols-outlined" aria-hidden="true">
              admin_panel_settings
            </span>
            <span>Administration</span>
          </span>
          <h1>Maintenance Tickets</h1>
          <p>Track, assign and resolve campus maintenance issues.</p>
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
      <section aria-label="Ticket Filters" className="asr-toolbar-card">
        <div className="asr-filter-group">
          <label htmlFor="am-status-filter" className="asr-filter-label">
            <span className="material-symbols-outlined" aria-hidden="true">
              filter_list
            </span>
            <span>Status</span>
          </label>
          <select
            id="am-status-filter"
            className="asr-filter-select"
            value={filter}
            onChange={(e) => handleFilterChange(e.target.value)}
          >
            <option value="">All Tickets</option>
            <option value="reported">Reported</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="sm-toolbar-right">
          <span className="sm-count-pill">
            <span className="material-symbols-outlined" aria-hidden="true">
              confirmation_number
            </span>
            <span>
              {tickets.length} {tickets.length === 1 ? 'Ticket' : 'Tickets'}
            </span>
          </span>

          <button
            type="button"
            className="sm-refresh-btn"
            aria-label="Refresh tickets"
            title="Refresh tickets"
            onClick={handleRefresh}
            disabled={loading}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              refresh
            </span>
          </button>
        </div>
      </section>

      {/* Split Workspace: Tickets Table + Details Panel */}
      <section
        aria-label="Maintenance Tickets Workspace"
        className={`asr-workspace${selected ? ' asr-workspace--split' : ''}`}
      >
        {/* Left: Maintenance Tickets Table */}
        <div className="sm-card asr-table-card">
          {loading ? (
            <div className="sm-state-box">
              <span className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">
                  hourglass_empty
                </span>
              </span>
              <h3>Loading maintenance tickets...</h3>
              <p>Fetching reported campus issues and current statuses.</p>
            </div>
          ) : tickets.length === 0 ? (
            <div className="sm-state-box">
              <span className="sm-state-icon" aria-hidden="true">
                <span className="material-symbols-outlined">handyman</span>
              </span>
              <h3>No tickets found</h3>
              <p>
                {filter
                  ? 'No maintenance tickets match the selected status filter.'
                  : 'There are no maintenance tickets to manage right now.'}
              </p>
              {filter && (
                <button
                  type="button"
                  className="sm-clear-search-btn"
                  onClick={() => handleFilterChange('')}
                >
                  Show All Tickets
                </button>
              )}
            </div>
          ) : (
            <div className="sm-table-wrap">
              <table className="sm-table asr-table">
                <thead>
                  <tr>
                    <th scope="col">Ticket</th>
                    <th scope="col">Reported By</th>
                    <th scope="col">Priority</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="sm-th-actions">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((ticket) => {
                    const isSelected = selected?.ticket_id === ticket.ticket_id
                    return (
                      <tr
                        key={ticket.ticket_id}
                        className={isSelected ? 'asr-row--selected' : ''}
                      >
                        <td>
                          <div className="asr-request-cell">
                            <div className="asr-request-title-row">
                              <span className="asr-id-code">
                                #{ticket.ticket_id}
                              </span>
                              <span className="sm-student-name">
                                {ticket.issue_category}
                              </span>
                            </div>
                            <span className="sm-muted-cell">
                              {ticket.resource_name ||
                                ticket.location_description ||
                                'Location not specified'}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className="asr-student-name">
                            {ticket.student_name}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`asr-badge asr-badge--${getPriorityTone(
                              ticket.priority
                            )}`}
                          >
                            {formatLabel(ticket.priority)}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`asr-badge asr-badge--${getStatusTone(
                              ticket.status
                            )}`}
                          >
                            {formatLabel(ticket.status)}
                          </span>
                        </td>
                        <td className="sm-td-actions">
                          <button
                            type="button"
                            className={`asr-review-btn${
                              isSelected ? ' asr-review-btn--active' : ''
                            }`}
                            onClick={() => openTicket(ticket)}
                          >
                            <span
                              className="material-symbols-outlined"
                              aria-hidden="true"
                            >
                              tune
                            </span>
                            <span>Manage</span>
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

        {/* Right: Ticket Details Panel */}
        {selected && (
          <aside
            aria-label="Ticket Details"
            className="sm-card asr-details-panel"
          >
            <div className="asr-details-header">
              <div className="asr-details-heading">
                <div className="asr-details-badges">
                  <span className="asr-id-code">#{selected.ticket_id}</span>
                  <span
                    className={`asr-badge asr-badge--${getStatusTone(
                      selected.status
                    )}`}
                  >
                    {formatLabel(selected.status)}
                  </span>
                  <span
                    className={`asr-badge asr-badge--${getPriorityTone(
                      selected.priority
                    )}`}
                  >
                    {formatLabel(selected.priority)}
                  </span>
                </div>
                <h2>{selected.issue_category}</h2>
              </div>

              <button
                type="button"
                className="asr-close-btn"
                aria-label="Close ticket details"
                onClick={() => setSelected(null)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="asr-details-body">
              {/* Issue Details Card */}
              <section aria-label="Issue Details" className="asr-info-card">
                <div className="asr-info-desc">
                  <span className="asr-section-label">Issue Description</span>
                  <p>{selected.description}</p>
                </div>

                <dl className="asr-meta-grid">
                  <div>
                    <dt>Reported By</dt>
                    <dd>{selected.student_name}</dd>
                  </div>
                  <div>
                    <dt>Student Email</dt>
                    <dd className="asr-break-all">{selected.student_email}</dd>
                  </div>
                  <div>
                    <dt>Resource Name</dt>
                    <dd>{selected.resource_name || 'Not linked'}</dd>
                  </div>
                  <div>
                    <dt>Location</dt>
                    <dd>
                      {selected.location_description ||
                        selected.resource_name ||
                        'Not specified'}
                    </dd>
                  </div>
                  <div className="asr-meta-full">
                    <dt>Reported Date &amp; Time</dt>
                    <dd>
                      {selected.created_at
                        ? new Date(selected.created_at).toLocaleString()
                        : '—'}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Previous Updates / Vertical Timeline */}
              <section
                aria-label="Previous Updates"
                className="asr-history-section"
              >
                <div className="asr-history-head">
                  <h3>Previous Updates</h3>
                  <span className="asr-history-count">
                    {selected.updates?.length || 0}{' '}
                    {(selected.updates?.length || 0) === 1
                      ? 'Update'
                      : 'Updates'}
                  </span>
                </div>

                {selected.updates?.length > 0 ? (
                  <ol className="asr-timeline">
                    {selected.updates.map((update) => (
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
                              {formatLabel(update.status)}
                            </span>
                            <small>
                              {update.updated_by} ({update.updated_by_role}) ·{' '}
                              {new Date(update.created_at).toLocaleString('en-IN')}
                            </small>
                          </div>
                          {update.remarks && <p>{update.remarks}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <div className="asr-history-empty">
                    <span
                      className="material-symbols-outlined"
                      aria-hidden="true"
                    >
                      history
                    </span>
                    <span>No previous updates.</span>
                  </div>
                )}
              </section>

              {/* Update Form or Closed Ticket State */}
              {isClosed ? (
                <section aria-label="Ticket Closed" className="asr-closed-card">
                  <span className="asr-closed-icon" aria-hidden="true">
                    <span className="material-symbols-outlined">lock</span>
                  </span>
                  <div>
                    <h3>Ticket Closed</h3>
                    <p>
                      This ticket has been{' '}
                      <strong>{formatLabel(selected.status)}</strong>. No
                      further updates are allowed.
                    </p>
                  </div>
                </section>
              ) : (
                <section
                  aria-label="Maintenance Update Form"
                  className="asr-update-section"
                >
                  <h3>Update Ticket</h3>
                  <form onSubmit={saveUpdate} className="asr-update-form">
                    <div className="sm-field">
                      <label htmlFor="am-update-status">Status</label>
                      <select
                        id="am-update-status"
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                      >
                        <option value="reported">Reported</option>
                        <option value="assigned">Assigned</option>
                        <option value="in_progress">In Progress</option>
                        <option value="resolved">Resolved</option>
                        <option value="rejected">Rejected</option>
                      </select>
                    </div>

                    <div className="sm-field">
                      <label htmlFor="am-update-assignee">Assign To</label>
                      <select
                        id="am-update-assignee"
                        value={assignedTo}
                        onChange={(e) => setAssignedTo(e.target.value)}
                      >
                        <option value="">Unassigned</option>
                        {staff.map((member) => (
                          <option
                            key={member.user_id}
                            value={member.user_id}
                          >
                            {member.name} ({member.role})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm-field">
                      <label htmlFor="am-update-notes">Resolution Notes</label>
                      <textarea
                        id="am-update-notes"
                        rows={4}
                        value={resolutionNotes}
                        onChange={(e) => setResolutionNotes(e.target.value)}
                        placeholder="Write work details or resolution notes..."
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
                      <span>
                        {saving ? 'Saving...' : 'Save Maintenance Update'}
                      </span>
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

export default AdminMaintenance
