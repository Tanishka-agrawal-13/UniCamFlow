
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api'

function StaffDashboard({
  user,
  onLogout,
  theme,
  onThemeToggle,
  unreadCount
}) {
  const navigate = useNavigate()

  const [department, setDepartment] = useState('')
  const [requests, setRequests] = useState([])
  const [tickets, setTickets] = useState([])
  const [stats, setStats] = useState({
    total_requests: 0,
    open_requests: 0,
    assigned_maintenance: 0
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [savingId, setSavingId] = useState(null)

  const [requestStatuses, setRequestStatuses] = useState({})
  const [requestNotes, setRequestNotes] = useState({})
  const [maintenanceNotes, setMaintenanceNotes] = useState({})

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const fetchOverview = useCallback(async () => {
    try {
      const response = await fetch(`${API}/staff/overview`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Unable to load dashboard')
      }

      setError('')
      setDepartment(data.department_name || '')
      setRequests(data.service_requests || [])
      setTickets(data.maintenance_tickets || [])
      setStats(data.stats || {
        total_requests: 0,
        open_requests: 0,
        assigned_maintenance: 0
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [token])

  
  useEffect(() => {
  const timer = setTimeout(() => {
    fetchOverview()
  }, 0)

  return () => clearTimeout(timer)
}, [fetchOverview])
  const updateRequestStatus = async (requestId) => {
    try {
      setSavingId(`request-${requestId}`)
      setMessage('')

      const request = requests.find(
        (item) => item.request_id === requestId
      )

      const status =
        requestStatuses[requestId] ?? request?.status

      const remarks = requestNotes[requestId] || ''

      const response = await fetch(
        `${API}/staff/service-requests/${requestId}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
         body: JSON.stringify({
         ...(status !== request?.status ? { status } : {}),
         remarks
        })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Update failed')
      }

      setMessage('Service request updated successfully.')

      setRequestNotes((previous) => {
        const updated = { ...previous }
        delete updated[requestId]
        return updated
      })

      setRequestStatuses((previous) => {
        const updated = { ...previous }
        delete updated[requestId]
        return updated
      })

      await fetchOverview()
    } catch (err) {
      setMessage(err.message)
    } finally {
      setSavingId(null)
    }
  }


const updateMaintenance = async (ticketId) => {
  try {
    setSavingId(`ticket-${ticketId}`)
    setMessage('')

    const ticket = tickets.find(
      (item) => item.ticket_id === ticketId
    )

    const response = await fetch(
      `${API}/staff/maintenance/${ticketId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
       body: JSON.stringify({
        ...(ticket.status !== tickets.find(
        (item) => item.ticket_id === ticketId
        )?.status ? { status: ticket.status } : {}),
         resolution_notes: maintenanceNotes[ticketId] ?? ''
       })
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || 'Update failed')
    }

    setMessage('Maintenance ticket updated successfully.')

    setMaintenanceNotes((previous) => {
      const updated = { ...previous }
      delete updated[ticketId]
      return updated
    })

    await fetchOverview()
  } catch (err) {
    setMessage(err.message)
  } finally {
    setSavingId(null)
  }
}


  const statusLabel = (status) => {
    return status?.replaceAll('_', ' ') || 'Unknown'
  }

  if (loading) {
    return (
      <div className="dashboard-page">
        <p style={{ padding: '30px' }}>
          Loading staff dashboard...
        </p>
      </div>
    )
  }

  return (
    <div className="dashboard-page">
      <nav className="dashboard-navbar">
        <div className="logo">
          UniCam<span>Flow</span>
        </div>

        <div className="dashboard-nav-right">
          <button
            className="theme-toggle"
            onClick={onThemeToggle}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? '🌙' : '☀️'}
          </button>

          <button
            className="profile-btn"
            onClick={() => navigate('/notifications')}
          >
            🔔{unreadCount > 0 ? ` ${unreadCount}` : ''}
          </button>

          <span className="user-name">{user.name}</span>

          <button
            className="logout-btn"
            onClick={onLogout}
          >
            Logout
          </button>
        </div>
      </nav>

      <main className="dashboard-content">
        <section className="welcome-section">
          <div>
            <p className="dashboard-eyebrow">
              STAFF DASHBOARD
            </p>

            <h1>Welcome, {user.name} 👋</h1>

            <p>
              Manage department requests and assigned campus maintenance.
            </p>

            <p>
              <strong>Department:</strong>{' '}
              {department || 'Not assigned'}
            </p>
          </div>
        </section>

        <section className="profile-card">
          <div className="profile-avatar">
            {user.name?.charAt(0).toUpperCase()}
          </div>

          <div className="profile-info">
            <h2>{user.name}</h2>

            <p>
              <strong>Email:</strong> {user.email}
            </p>

            <p>
              <strong>Role:</strong> Staff / Faculty
            </p>

            <p>
              <strong>Department:</strong> {department || 'Not assigned'}
            </p>
          </div>

          <button
            className="profile-btn"
            onClick={() => navigate('/profile-settings')}
          >
            View Profile
          </button>
        </section>

        {error && <p className="admin-error">{error}</p>}

        {message && (
          <p style={{ margin: '12px 0' }}>{message}</p>
        )}

        <section className="admin-stats-grid">
          <div className="admin-stat-card">
            <h3>Total Department Requests</h3>
            <h2>{stats.total_requests}</h2>
          </div>

          <div className="admin-stat-card">
            <h3>Open Requests</h3>
            <h2>{stats.open_requests}</h2>
          </div>

          <div className="admin-stat-card">
            <h3>Assigned Maintenance</h3>
            <h2>{stats.assigned_maintenance}</h2>
          </div>
        </section>

        <section className="admin-section">
          <h2>Department Service Requests</h2>

          <p>
            Requests submitted to {department || 'your department'}.
          </p>

          {requests.length === 0 ? (
            <p>No service requests found.</p>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Request</th>
                    <th>Requested By</th>
                    <th>Category</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Update</th>
                  </tr>
                </thead>

                <tbody>
                  {requests.map((request) => (
                    <tr key={request.request_id}>
                      <td>
                        <strong>{request.subject}</strong>
                        <p>{request.description}</p>
<small>#{request.request_id}</small>

<div className="request-update-history">
  <strong>Update History</strong>

  {!request.updates?.length ? (
    <p>No updates yet.</p>
  ) : (
    request.updates.map((update) => (
      <div
        className="request-update-item"
        key={update.update_id}
      >
        <strong>{update.updated_by || 'Staff'}</strong>
        <br />
        <small>
          {new Date(update.created_at).toLocaleString()}
        </small>
        <p>Status: {statusLabel(update.status)}</p>
        {update.remarks && <p>{update.remarks}</p>}
      </div>
    ))
  )}
</div>
                      </td>

                      <td>
                        {request.requester_name}
                        <br />
                        <small>{request.requester_role}</small>
                        <br />
                        <small>{request.requester_email}</small>
                      </td>

                      <td>{request.category_name}</td>
                      <td>{request.priority}</td>
                      <td>{statusLabel(request.status)}</td>

                      <td>
                        {request.status === 'resolved' ||
                        request.status === 'rejected' ? (
                          <span>Closed</span>
                        ) : (
                          <div style={{ minWidth: '190px' }}>
                            <select
                              value={
                                requestStatuses[request.request_id] ??
                                request.status
                              }
                              disabled={
                                savingId === `request-${request.request_id}`
                              }
                              onChange={(event) =>
                                setRequestStatuses((previous) => ({
                                  ...previous,
                                  [request.request_id]: event.target.value
                                }))
                              }
                            >
                              <option value="submitted">Submitted</option>
                              <option value="assigned">Assigned</option>
                              <option value="in_progress">In Progress</option>
                              <option value="resolved">Resolved</option>
                            </select>

                            <textarea
                              rows="2"
                              placeholder="Add remarks or work update..."
                              value={requestNotes[request.request_id] ?? ''}
                              disabled={
                                savingId === `request-${request.request_id}`
                              }
                              onChange={(event) =>
                                setRequestNotes((previous) => ({
                                  ...previous,
                                  [request.request_id]: event.target.value
                                }))
                              }
                              style={{
                                width: '100%',
                                marginTop: '8px'
                              }}
                            />

                            <button
                              className="admin-small-btn"
                              disabled={
                                savingId === `request-${request.request_id}`
                              }
                              onClick={() =>
                                updateRequestStatus(request.request_id)
                              }
                            >
                              {savingId === `request-${request.request_id}`
                                ? 'Saving...'
                                : 'Save Update'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="admin-section">
          <h2>My Assigned Maintenance Tickets</h2>

          <p>
            Only maintenance tickets assigned to your account appear here.
          </p>

          {tickets.length === 0 ? (
            <p>No maintenance tickets assigned to you.</p>
          ) : (
            <div className="admin-table-wrapper">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Reported By</th>
                    <th>Location</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Update</th>
                  </tr>
                </thead>

                <tbody>
                  {tickets.map((ticket) => (
                    <tr key={ticket.ticket_id}>
                      <td>
                        <strong>
                          #{ticket.ticket_id} - {ticket.issue_category}
                        </strong>
                       <p>{ticket.description}</p>

<div className="request-update-history">
  <strong>Update History</strong>

  {!ticket.updates?.length ? (
    <p>No updates yet.</p>
  ) : (
    ticket.updates.map((update) => (
      <div
        className="request-update-item"
        key={update.update_id}
      >
        <strong>{update.updated_by || 'Staff'}</strong>
        <br />
        <small>
          {new Date(update.created_at).toLocaleString()}
        </small>
        <p>Status: {statusLabel(update.status)}</p>
        {update.remarks && <p>{update.remarks}</p>}
      </div>
    ))
  )}
</div>
                      </td>

                      <td>
                        {ticket.requester_name}
                        <br />
                        <small>{ticket.requester_role}</small>
                        <br />
                        <small>{ticket.requester_email}</small>
                      </td>

                      <td>
                        {ticket.resource_name || 'General location'}
                        <br />
                        {ticket.room_number ||
                          ticket.location_description ||
                          ''}
                      </td>

                      <td>{ticket.priority}</td>
                      <td>{statusLabel(ticket.status)}</td>

                      <td>
                        {ticket.status === 'resolved' ||
                        ticket.status === 'rejected' ? (
                          <span>Closed</span>
                        ) : (
                          <div style={{ minWidth: '170px' }}>
                            <select
                              value={ticket.status}
                              disabled={
                                savingId === `ticket-${ticket.ticket_id}`
                              }
                              onChange={(event) =>
                                setTickets((previous) =>
                                  previous.map((item) =>
                                    item.ticket_id === ticket.ticket_id
                                      ? {
                                          ...item,
                                          status: event.target.value
                                        }
                                      : item
                                  )
                                )
                              }
                            >
                              <option value="reported">Reported</option>
                              <option value="assigned">Assigned</option>
                              <option value="in_progress">In Progress</option>
                              <option value="resolved">Resolved</option>
                            </select>

                            <textarea
                              rows="2"
                              placeholder="Resolution notes / work update..."
                              value={maintenanceNotes[ticket.ticket_id] ?? ''}

                              disabled={
                                savingId === `ticket-${ticket.ticket_id}`
                              }
                              onChange={(event) =>
                                setMaintenanceNotes((previous) => ({
                                  ...previous,
                                  [ticket.ticket_id]: event.target.value
                                }))
                              }
                              style={{
                                width: '100%',
                                marginTop: '8px'
                              }}
                            />

                            <button
                              className="admin-small-btn"
                              disabled={
                                savingId === `ticket-${ticket.ticket_id}`
                              }
                              onClick={() =>
                                updateMaintenance(ticket.ticket_id)
                              }
                            >
                              {savingId === `ticket-${ticket.ticket_id}`
                                ? 'Saving...'
                                : 'Save Update'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default StaffDashboard
