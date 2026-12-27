import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'

function Maintenance() {
  const navigate = useNavigate()

  const [resources, setResources] = useState([])
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)

  const [showForm, setShowForm] = useState(false)

  const [formData, setFormData] = useState({
   resource_id: '',
   location_description: '',
   issue_category: '',
   description: '',
   priority: 'medium'
  })

  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  // Fetch resources + user's tickets
  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }

    const fetchMaintenanceData = async () => {
      try {
        const headers = {
          Authorization: `Bearer ${token}`
        }

        const [resourcesResponse, ticketsResponse] =
          await Promise.all([
            fetch(
              'http://localhost:5000/api/maintenance/resources',
              { headers }
            ),
            fetch(
              'http://localhost:5000/api/maintenance/my',
              { headers }
            )
          ])

        const resourcesData =
          await resourcesResponse.json()

        const ticketsData =
          await ticketsResponse.json()

        setResources(resourcesData.resources || [])
        setTickets(ticketsData.tickets || [])

      } catch (error) {
        console.error(
          'Failed to load maintenance data:',
          error
        )
      } finally {
        setLoading(false)
      }
    }

    fetchMaintenanceData()
  }, [navigate, token])


  const handleChange = (event) => {
    const { name, value } = event.target

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }))
  }


  const handleSubmit = async (event) => {
    event.preventDefault()

    if (
      !formData.issue_category ||
      !formData.description.trim()
    ) {
      setMessage(
        'Please select an issue category and describe the problem.'
      )
      return
    }

    try {
      setSubmitting(true)
      setMessage('')

      const response = await fetch(
        'http://localhost:5000/api/maintenance',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
body: JSON.stringify({
  resource_id:
    formData.resource_id &&
    formData.resource_id !== 'other'
      ? formData.resource_id
      : null,

  location_description:
    formData.resource_id === 'other'
      ? formData.location_description
      : null,

  issue_category:
    formData.issue_category,

  description:
    formData.description,

  priority:
    formData.priority
})
        }
      )

      const data = await response.json()

      if (!response.ok) {
        setMessage(
          data.message ||
          'Failed to submit maintenance request.'
        )
        return
      }

      setMessage(
        `Issue reported successfully. Ticket #${data.ticket_id}`
      )

      setFormData({
        resource_id: '',
        location_description: '',
        issue_category: '',
        description: '',
        priority: 'medium'
      })

      setShowForm(false)

      // Refresh ticket list
      const ticketsResponse = await fetch(
        'http://localhost:5000/api/maintenance/my',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const ticketsData =
        await ticketsResponse.json()

      setTickets(ticketsData.tickets || [])

    } catch (error) {
      console.error(
        'Submit maintenance request error:',
        error
      )

      setMessage(
        'Something went wrong. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }


  const getStatusClass = (status) => {
    return `maintenance-status status-${status}`
  }


  if (loading) {
    return (
      <div className="maintenance-page">
        <div className="maintenance-loading">
          Loading maintenance...
        </div>
      </div>
    )
  }


  return (
    <div className="maintenance-page">

      {/* Navbar */}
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
            onClick={() => navigate('/dashboard')}
          >
            ← Dashboard
          </button>

        </div>

      </nav>


      <main className="maintenance-content">

        {/* Header */}
        <section className="maintenance-header">

          <div>
            <p className="maintenance-eyebrow">
              CAMPUS MAINTENANCE
            </p>

            <h1>Maintenance & Issues</h1>

            <p>
              Report problems with campus rooms,
              facilities, or equipment and track
              their progress.
            </p>
          </div>

          <button
            className="maintenance-primary-btn"
            onClick={() => {
              setShowForm(true)
              setMessage('')
            }}
          >
            + Report an Issue
          </button>

        </section>


        {/* Message */}
        {message && (
          <div className="maintenance-message">
            {message}
          </div>
        )}


        {/* Report form */}
        {showForm && (
          <section className="maintenance-form-card">

            <div className="maintenance-form-header">

              <div>
                <p className="maintenance-eyebrow">
                  NEW REQUEST
                </p>

                <h2>Report a Campus Issue</h2>
              </div>

              <button
                className="maintenance-close-btn"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>

            </div>


            <form onSubmit={handleSubmit}>

              <div className="maintenance-form-grid">

                {/* Resource */}
                <div className="maintenance-field">

                  <label>
                    Resource / Facility
                  </label>

                  <select
                    name="resource_id"
                    value={formData.resource_id}
                    onChange={handleChange}
                  >
                   <option value="">
                    Select a resource
                   </option>

                   {resources.map((resource) => (
                    <option
                      key={resource.resource_id}
                      value={resource.resource_id}
                    >
                     {resource.resource_name}
                     {resource.room_number
                       ? ` — Room ${resource.room_number}`
                       : ''}
                      </option>
                    ))}

                   <option value="other">
                     Other / Not Listed
                   </option>

                  </select>

                </div>

{formData.resource_id === 'other' && (
  <div className="maintenance-field">
    <label>
      Specific Location *
    </label>

    <input
      type="text"
      name="location_description"
      value={formData.location_description}
      onChange={handleChange}
      placeholder="e.g. Girls Washroom — B Block — Ground Floor"
      required
    />

    <small>
      Enter the exact location so the maintenance team can find it.
    </small>
  </div>
)}

                {/* Category */}
                <div className="maintenance-field">

                  <label>
                    Issue Category *
                  </label>

                  <select
                    name="issue_category"
                    value={formData.issue_category}
                    onChange={handleChange}
                    required
                  >

                    <option value="">
                      Select issue type
                    </option>

                    <option value="Electrical">
                      Electrical
                    </option>

                    <option value="Furniture">
                      Furniture
                    </option>

                    <option value="Cleanliness">
                      Cleanliness
                    </option>

                    <option value="Air Conditioning">
                      Air Conditioning
                    </option>

                    <option value="Plumbing">
                      Plumbing
                    </option>

                    <option value="Internet / Network">
                      Internet / Network
                    </option>

                    <option value="Equipment">
                      Equipment
                    </option>

                    <option value="Safety">
                      Safety
                    </option>

                    <option value="Other">
                      Other
                    </option>

                  </select>

                </div>


                {/* Priority */}
                <div className="maintenance-field">

                  <label>
                    Priority
                  </label>

                  <select
                    name="priority"
                    value={formData.priority}
                    onChange={handleChange}
                  >

                    <option value="low">
                      Low
                    </option>

                    <option value="medium">
                      Medium
                    </option>

                    <option value="high">
                      High
                    </option>

                    <option value="urgent">
                      Urgent
                    </option>

                  </select>

                </div>

              </div>


              {/* Description */}
              <div className="maintenance-field">

                <label>
                  Describe the problem *
                </label>

                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Explain what is wrong, where it is happening, and any useful details..."
                  rows="5"
                  required
                />

              </div>


              {/* Actions */}
              <div className="maintenance-form-actions">

                <button
                  type="button"
                  className="maintenance-secondary-btn"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="maintenance-primary-btn"
                  disabled={submitting}
                >
                  {submitting
                    ? 'Submitting...'
                    : 'Submit Issue'}
                </button>

              </div>

            </form>

          </section>
        )}


        {/* Tickets */}
        <section className="maintenance-tickets-section">

          <div className="maintenance-section-heading">

            <div>
              <p className="maintenance-eyebrow">
                YOUR REQUESTS
              </p>

              <h2>My Maintenance Requests</h2>
            </div>

            <span className="maintenance-ticket-count">
              {tickets.length}
            </span>

          </div>


          {tickets.length === 0 ? (

            <div className="maintenance-empty">

              <div className="maintenance-empty-icon">
                🛠️
              </div>

              <h3>No maintenance requests yet</h3>

              <p>
                If you notice a problem on campus,
                report it here and track its progress.
              </p>

              <button
                className="maintenance-primary-btn"
                onClick={() => setShowForm(true)}
              >
                Report an Issue
              </button>

            </div>

          ) : (

            <div className="maintenance-ticket-list">

              {tickets.map((ticket) => (

                <article
                  className="maintenance-ticket-card"
                  key={ticket.ticket_id}
                >

                  <div className="maintenance-ticket-top">

                    <div>

                      <span className="maintenance-ticket-id">
                        Ticket #{ticket.ticket_id}
                      </span>

                      <h3>
                        {ticket.issue_category}
                      </h3>

                    </div>

                    <span
                      className={getStatusClass(
                        ticket.status
                      )}
                    >
                      {ticket.status
                        .replace('_', ' ')}
                    </span>

                  </div>


                  <p className="maintenance-ticket-description">
                    {ticket.description}
                  </p>


                  <div className="maintenance-ticket-meta">

                    <span>
                      📍{' '}
                      {ticket.location_description ||
                        ticket.resource_name ||
                        'General campus issue'}
                    </span>

                    <span>
                      ⚡{' '}
                      {ticket.priority}
                    </span>

                    <span>
                      📅{' '}
                      {new Date(
                        ticket.created_at
                      ).toLocaleDateString(
                        'en-IN'
                      )}
                    </span>

                  </div>


                  <button
                    className="maintenance-view-btn"
                    onClick={() =>
                      navigate(
                        `/maintenance/${ticket.ticket_id}`
                      )
                    }
                  >
                    View Details →
                  </button>

                </article>

              ))}

            </div>

          )}

        </section>

      </main>

    </div>
  )
}

export default Maintenance