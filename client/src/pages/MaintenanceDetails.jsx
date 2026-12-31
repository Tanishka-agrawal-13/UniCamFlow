import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import '../App.css'

function MaintenanceDetails() {
  const navigate = useNavigate()
  const { ticketId } = useParams()

  const [ticket, setTicket] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }

    const fetchTicket = async () => {
      try {
        const response = await fetch(
          `http://localhost:5000/api/maintenance/${ticketId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )

        const data = await response.json()

        if (!response.ok) {
          setError(
            data.message ||
            'Failed to load maintenance ticket.'
          )
          return
        }

        setTicket(data.ticket)
      } catch (error) {
        console.error(
          'Failed to load maintenance ticket:',
          error
        )

        setError(
          'Something went wrong while loading the ticket.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchTicket()
  }, [navigate, ticketId, token])


  if (loading) {
    return (
      <div className="maintenance-page">
        <div className="maintenance-loading">
          Loading ticket details...
        </div>
      </div>
    )
  }


  if (error) {
    return (
      <div className="maintenance-page">

        <nav className="dashboard-navbar">
          <div
            className="logo"
            onClick={() => navigate('/dashboard')}
            style={{ cursor: 'pointer' }}
          >
            UniCam<span>Flow</span>
          </div>
        </nav>

        <main className="maintenance-content">

          <button
            className="back-btn"
            onClick={() => navigate('/maintenance')}
          >
            ← Back to Maintenance
          </button>

          <div className="maintenance-empty">
            <div className="maintenance-empty-icon">
              ⚠️
            </div>

            <h3>Ticket could not be loaded</h3>

            <p>{error}</p>

            <button
              className="maintenance-primary-btn"
              onClick={() => navigate('/maintenance')}
            >
              Back to Requests
            </button>
          </div>

        </main>

      </div>
    )
  }


  if (!ticket) return null


  const getStatusClass = (status) => {
    return `maintenance-status status-${status}`
  }


  return (
  <div className="maintenance-page">

    <nav className="dashboard-navbar">
      <div
        className="logo"
        onClick={() => navigate('/dashboard')}
        style={{ cursor: 'pointer' }}
      >
        UniCam<span>Flow</span>
      </div>

      <div className="dashboard-nav-right">
        <button
          className="back-btn"
          onClick={() => navigate('/maintenance')}
        >
          ← Maintenance
        </button>
      </div>
    </nav>

    <main className="maintenance-details-content">

      {/* Page header */}
      <section className="maintenance-details-header">

        <div>
          <p className="maintenance-eyebrow">
            MAINTENANCE REQUEST
          </p>

          <h1>Ticket #{ticket.ticket_id}</h1>

          <p>
            Track the details and current progress of your request.
          </p>
        </div>

        <span className={getStatusClass(ticket.status)}>
          {ticket.status.replace('_', ' ')}
        </span>

      </section>


      {/* Main details card */}
      <section className="maintenance-details-card">

        <div className="maintenance-details-card-header">
          <div>
            <span className="maintenance-details-label">
              ISSUE CATEGORY
            </span>

            <h2>{ticket.issue_category}</h2>
          </div>

          <span className="maintenance-ticket-number">
            #{ticket.ticket_id}
          </span>
        </div>


        <div className="maintenance-details-info-grid">

          <div className="maintenance-info-box">
            <span>Location</span>

            <strong>
              {ticket.location_description ||
                ticket.resource_name ||
                'General campus issue'}
            </strong>
          </div>


          <div className="maintenance-info-box">
            <span>Priority</span>

            <strong className={`priority-${ticket.priority}`}>
              {ticket.priority}
            </strong>
          </div>


          <div className="maintenance-info-box">
            <span>Reported On</span>

            <strong>
              {new Date(
                ticket.created_at
              ).toLocaleDateString('en-IN')}
            </strong>
          </div>


          <div className="maintenance-info-box">
            <span>Last Updated</span>

            <strong>
              {new Date(
                ticket.updated_at
              ).toLocaleDateString('en-IN')}
            </strong>
          </div>

        </div>


        <div className="maintenance-details-description">

          <span>DESCRIPTION</span>

          <p>
            {ticket.description}
          </p>

        </div>


        <div className="maintenance-details-resolution">
  <span>UPDATE HISTORY</span>

  {ticket.updates?.length > 0 ? (
    <div className="maintenance-update-history">
      {ticket.updates.map((update) => (
        <div
          key={update.update_id}
          className="maintenance-update-item"
        >
          <div>
            <strong>{update.updated_by || 'Staff'}</strong>

            <span className={getStatusClass(update.status)}>
              {update.status.replace('_', ' ')}
            </span>
          </div>

          {update.remarks && <p>{update.remarks}</p>}

          <small>
            {new Date(update.created_at).toLocaleString('en-IN')}
          </small>
        </div>
      ))}
    </div>
  ) : ticket.resolution_notes ? (
    <p>{ticket.resolution_notes}</p>
  ) : (
    <p>No updates have been posted yet.</p>
  )}
</div>

      </section>


      {/* Progress */}
      <section className="maintenance-progress-card">

        <div className="maintenance-progress-header">

          <div>
            <span className="maintenance-details-label">
              REQUEST PROGRESS
            </span>

            <h2>Track your issue</h2>
          </div>

          <span className={getStatusClass(ticket.status)}>
            {ticket.status.replace('_', ' ')}
          </span>

        </div>


        <div className="maintenance-progress">

          <div
            className={
              ticket.status !== 'rejected'
                ? 'maintenance-progress-step active'
                : 'maintenance-progress-step'
            }
          >
            <span>1</span>
            <p>Reported</p>
          </div>


          <div
            className={
              ['assigned', 'in_progress', 'resolved']
                .includes(ticket.status)
                ? 'maintenance-progress-step active'
                : 'maintenance-progress-step'
            }
          >
            <span>2</span>
            <p>Assigned</p>
          </div>


          <div
            className={
              ['in_progress', 'resolved']
                .includes(ticket.status)
                ? 'maintenance-progress-step active'
                : 'maintenance-progress-step'
            }
          >
            <span>3</span>
            <p>In Progress</p>
          </div>


          <div
            className={
              ticket.status === 'resolved'
                ? 'maintenance-progress-step active'
                : 'maintenance-progress-step'
            }
          >
            <span>4</span>
            <p>Resolved</p>
          </div>

        </div>

      </section>


      <button
        className="maintenance-details-back"
        onClick={() => navigate('/maintenance')}
      >
        ← Back to My Requests
      </button>

    </main>

  </div>
 )
}

export default MaintenanceDetails