
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api'

function AdminServiceRequests() {
  const navigate = useNavigate()
  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  }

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

  const fetchRequests = async () => {
    try {
      setLoading(true)
      const url = filter
        ? `${API}/admin/service-requests?status=${filter}`
        : `${API}/admin/service-requests`

      const response = await fetch(url, { headers })
      const data = await response.json()

      if (!response.ok) throw new Error(data.message)

      setRequests(data.requests || [])
      setError('')
    } catch (err) {
      setError(err.message || 'Unable to load requests')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRequests()
  }, [filter])

  const openRequest = async (id) => {
    setError('')
    setMessage('')

    try {
      const response = await fetch(
        `${API}/admin/service-requests/${id}`,
        { headers }
      )
      const data = await response.json()
      

      if (!response.ok) throw new Error(data.message)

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
      if (!response.ok) throw new Error(data.message)

      setMessage(data.message)
      setRemarks('')
      await fetchRequests()
      await openRequest(selected.request_id)
    } catch (err) {
      setError(err.message || 'Unable to update request')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="admin-page">
      <nav className="admin-page-navbar">
        <button className="admin-back-btn" onClick={() => navigate('/dashboard')}>
          ← Dashboard
        </button>
        <h2>Service Request Management</h2>
        <span />
      </nav>

      <main className="admin-page-content">
        <div className="admin-page-heading">
          <div>
            <p className="dashboard-eyebrow">ADMINISTRATION</p>
            <h1>Service Requests</h1>
            <p>Review student requests and update their progress.</p>
          </div>
        </div>

        {message && <p className="admin-success">{message}</p>}
        {error && <p className="admin-error">{error}</p>}

        <div className="admin-toolbar">
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All Requests</option>
            <option value="submitted">Submitted</option>
            <option value="assigned">Assigned</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>
          <span>{requests.length} request(s)</span>
        </div>

        <div className="admin-management-layout">
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Student</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan="5">Loading requests...</td></tr>
                ) : requests.length === 0 ? (
                  <tr><td colSpan="5">No requests found.</td></tr>
                ) : requests.map((request) => (
                  <tr key={request.request_id}>
                    <td>
                      <strong>#{request.request_id} — {request.subject}</strong>
                      <small className="admin-table-subtext">
                        {request.department_name} / {request.category_name}
                      </small>
                    </td>
                    <td>{request.student_name}</td>
                    <td>{request.priority}</td>
                    <td>
                      <span className="admin-status">{request.status.replace('_', ' ')}</span>
                    </td>
                    <td>
                      <button
                        className="admin-small-btn"
                        onClick={() => openRequest(request.request_id)}
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selected && (
            <section className="admin-detail-card">
              <div className="admin-detail-heading">
                <h2>Request #{selected.request_id}</h2>
                <button
                  className="admin-close-btn"
                  onClick={() => setSelected(null)}
                >
                  ✕
                </button>
              </div>

              <h3>{selected.subject}</h3>
              <p>{selected.description}</p>

              <div className="admin-detail-meta">
                <p><strong>Student:</strong> {selected.student_name}</p>
                <p><strong>Email:</strong> {selected.student_email}</p>
                <p><strong>Student ID:</strong> {selected.enrollment_id || '—'}</p>
                <p><strong>Department:</strong> {selected.department_name}</p>
                <p><strong>Category:</strong> {selected.category_name}</p>
                <p><strong>Submitted:</strong> {new Date(selected.created_at).toLocaleString()}</p>
              </div>

 {['resolved', 'rejected'].includes(selected.status) ? (
  <div className="admin-closed-status">
    <strong>Closed</strong>
    <p>
      This request has been {selected.status}.
      No further updates are allowed.
    </p>
  </div>
) : (
  <form onSubmit={saveUpdate} className="admin-update-form">
    <label>
      Status
      <select value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="submitted">Submitted</option>
        <option value="assigned">Assigned</option>
        <option value="in_progress">In Progress</option>
        <option value="resolved">Resolved</option>
        <option value="rejected">Rejected</option>
      </select>
    </label>

    <label>
      Remarks / Update
      <textarea
        value={remarks}
        onChange={(e) => setRemarks(e.target.value)}
        placeholder="Add an update for the request history..."
        rows="3"
      />
    </label>

    <button className="admin-primary-btn" disabled={saving}>
      {saving ? 'Saving...' : 'Save Update'}
    </button>
  </form>
)}

              <div className="admin-history">
                <h3>Request History</h3>
                {updates.length === 0 ? (
                  <p>No updates recorded yet.</p>
                ) : updates.map((update) => (
                  <div className="admin-history-item" key={update.update_id}>
                    <strong>{update.status.replace('_', ' ')}</strong>
                    <small>
                      {update.updated_by} · {new Date(update.created_at).toLocaleString()}
                    </small>
                    {update.remarks && <p>{update.remarks}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

export default AdminServiceRequests
