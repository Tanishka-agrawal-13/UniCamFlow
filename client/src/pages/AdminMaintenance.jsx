
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api'

function AdminMaintenance() {
  const navigate = useNavigate()

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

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

  const fetchTickets = useCallback(async () => {
    try {
      setLoading(true)

      const url = filter
        ? `${API}/admin/maintenance?status=${filter}`
        : `${API}/admin/maintenance`

      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load tickets')
      }

      const ticketList = data.tickets || []
      setTickets(ticketList)
      setError('')

      return ticketList
    } catch (err) {
      setError(err.message || 'Unable to load maintenance tickets')
      return []
    } finally {
      setLoading(false)
    }
  }, [filter, token])

  const fetchStaff = useCallback(async () => {
    try {
      const response = await fetch(
        `${API}/admin/maintenance/staff`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load staff')
      }

      setStaff(data.staff || [])
    } catch (err) {
      console.error('Staff fetch error:', err)
    }
  }, [token])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTickets()
    }, 0)

    return () => clearTimeout(timer)
  }, [fetchTickets])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchStaff()
    }, 0)

    return () => clearTimeout(timer)
  }, [fetchStaff])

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
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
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

      setMessage(data.message)

      const updatedTickets = await fetchTickets()

      const refreshed = updatedTickets.find(
        (ticket) => ticket.ticket_id === selected.ticket_id
      )

      if (refreshed) {
        openTicket(refreshed)
      } else {
        setSelected(null)
      }

      setResolutionNotes('')
    } catch (err) {
      setError(err.message || 'Unable to update maintenance ticket')
    } finally {
      setSaving(false)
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

        <h2>Maintenance Management</h2>
        <span />
      </nav>

      <main className="admin-page-content">
        <div className="admin-page-heading">
          <div>
            <p className="dashboard-eyebrow">ADMINISTRATION</p>
            <h1>Maintenance Tickets</h1>
            <p>Track, assign and resolve campus maintenance issues.</p>
          </div>
        </div>

        {message && <p className="admin-success">{message}</p>}
        {error && <p className="admin-error">{error}</p>}

        <div className="admin-toolbar">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All Tickets</option>
            <option value="reported">Reported</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>

          <span>{tickets.length} ticket(s)</span>
        </div>

        <div className="admin-management-layout">
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Reported By</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="5">Loading tickets...</td>
                  </tr>
                ) : tickets.length === 0 ? (
                  <tr>
                    <td colSpan="5">No maintenance tickets found.</td>
                  </tr>
                ) : (
                  tickets.map((ticket) => (
                    <tr key={ticket.ticket_id}>
                      <td>
                        <strong>
                          #{ticket.ticket_id} — {ticket.issue_category}
                        </strong>

                        <small className="admin-table-subtext">
                          {ticket.resource_name ||
                            ticket.location_description ||
                            'Location not specified'}
                        </small>
                      </td>

                      <td>{ticket.student_name}</td>
                      <td>{ticket.priority}</td>

                      <td>
                        <span className="admin-status">
                          {ticket.status.replace('_', ' ')}
                        </span>
                      </td>

                      <td>
                        <button
                          className="admin-small-btn"
                          onClick={() => openTicket(ticket)}
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {selected && (
            <section className="admin-detail-card">
              <div className="admin-detail-heading">
                <h2>Ticket #{selected.ticket_id}</h2>

                <button
                  className="admin-close-btn"
                  onClick={() => setSelected(null)}
                >
                  ✕
                </button>
              </div>

              <h3>{selected.issue_category}</h3>
              <p>{selected.description}</p>

              <div className="admin-detail-meta">
                <p>
                  <strong>Reported by:</strong> {selected.student_name}
                </p>

                <p>
                  <strong>Email:</strong> {selected.student_email}
                </p>

                <p>
                  <strong>Resource:</strong>{' '}
                  {selected.resource_name || 'Not linked'}
                </p>

                <p>
                  <strong>Location:</strong>{' '}
                  {selected.location_description ||
                    selected.resource_name ||
                    'Not specified'}
                </p>

                <p>
                  <strong>Reported:</strong>{' '}
                  {new Date(selected.created_at).toLocaleString()}
                </p>
              </div>

              <div className="maintenance-update-history">
                <h3>Previous Updates</h3>

                {selected.updates?.length > 0 ? (
                  selected.updates.map((update) => (
                    <div
                      key={update.update_id}
                      className="maintenance-update-item"
                    >
                      <strong>
                        {update.updated_by} ({update.updated_by_role})
                      </strong>

                      <p>
                        Status: {update.status.replace('_', ' ')}
                      </p>

                      {update.remarks && <p>{update.remarks}</p>}

                      <small>
                        {new Date(update.created_at).toLocaleString('en-IN')}
                      </small>
                    </div>
                  ))
                ) : (
                  <p>No previous updates.</p>
                )}
              </div>

              {['resolved', 'rejected'].includes(selected.status) ? (
                <div className="admin-closed-ticket">
                  <h3>Ticket Closed</h3>

                  <p>
                    This ticket has been {selected.status}.
                    No further updates are allowed.
                  </p>
                </div>
              ) : (
                <form onSubmit={saveUpdate} className="admin-update-form">
                  <label>
                    Status

                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      <option value="reported">Reported</option>
                      <option value="assigned">Assigned</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </label>

                  <label>
                    Assign To

                    <select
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
                  </label>

                  <label>
                    Resolution Notes

                    <textarea
                      rows="4"
                      value={resolutionNotes}
                      onChange={(e) => setResolutionNotes(e.target.value)}
                      placeholder="Write work details or resolution notes..."
                    />
                  </label>

                  <button
                    className="admin-primary-btn"
                    disabled={saving}
                  >
                    {saving ? 'Saving...' : 'Save Maintenance Update'}
                  </button>
                </form>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

export default AdminMaintenance
