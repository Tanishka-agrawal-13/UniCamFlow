import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import "./App.css";

function ResourceBooking() {
  const navigate = useNavigate()
  const [theme, setTheme] = useState(
    localStorage.getItem('unicamflow-theme') || 'light'
  )

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('unicamflow-theme', theme)
  }, [theme])

  const [resources, setResources] = useState([])
  const [bookings, setBookings] = useState([])

  const [loadingResources, setLoadingResources] = useState(true)
  const [loadingBookings, setLoadingBookings] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [formData, setFormData] = useState({
    resource_id: '',
    booking_date: '',
    start_time: '',
    end_time: '',
    purpose: '',
    participants: ''
  })

  // --------------------------------------------------
  // TOKEN
  // --------------------------------------------------

  const getToken = () => {
    return (
      localStorage.getItem('token') ||
      sessionStorage.getItem('token')
    )
  }

  // --------------------------------------------------
  // FETCH RESOURCES
  // --------------------------------------------------

  const fetchResources = async () => {
    try {
      setLoadingResources(true)

      const token = getToken()

      const response = await fetch(
        'http://localhost:5000/api/bookings/resources',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        alert(data.message || 'Failed to load resources')
        return
      }

      setResources(data.resources || [])
    } catch (error) {
      console.error(error)
      alert('Unable to load resources')
    } finally {
      setLoadingResources(false)
    }
  }

  // --------------------------------------------------
  // FETCH MY BOOKINGS
  // --------------------------------------------------

  const fetchMyBookings = async () => {
    try {
      setLoadingBookings(true)

      const token = getToken()

      const response = await fetch(
        'http://localhost:5000/api/bookings/my',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        alert(data.message || 'Failed to load bookings')
        return
      }

      setBookings(data.bookings || [])
    } catch (error) {
      console.error(error)
      alert('Unable to load bookings')
    } finally {
      setLoadingBookings(false)
    }
  }

  useEffect(() => {
    const token = getToken()

    if (!token) {
      navigate('/login')
      return
    }

    fetchResources()
    fetchMyBookings()
  }, [navigate])

  // --------------------------------------------------
  // FORM CHANGE
  // --------------------------------------------------

  const handleChange = (e) => {
    const { name, value } = e.target

    setFormData((current) => ({
      ...current,
      [name]: value
    }))
  }

  // --------------------------------------------------
  // RESET FORM
  // --------------------------------------------------

  const resetForm = () => {
    setFormData({
      resource_id: '',
      booking_date: '',
      start_time: '',
      end_time: '',
      purpose: '',
      participants: ''
    })
  }

  // --------------------------------------------------
  // SUBMIT BOOKING
  // --------------------------------------------------

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (formData.end_time <= formData.start_time) {
      alert('End time must be after start time.')
      return
    }

    try {
      setSubmitting(true)

      const token = getToken()

      const response = await fetch(
        'http://localhost:5000/api/bookings',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            resource_id: formData.resource_id,
            booking_date: formData.booking_date,
            start_time: formData.start_time,
            end_time: formData.end_time,
            purpose: formData.purpose,
            participants: formData.participants || null
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        alert(data.message || 'Failed to submit booking')
        return
      }

      alert(
        `Booking request submitted successfully!\nBooking ID: UCF-B${data.booking_id}`
      )

      resetForm()

      await fetchMyBookings()
    } catch (error) {
      console.error(error)

      alert(
        'Unable to connect to the server. Please try again.'
      )
    } finally {
      setSubmitting(false)
    }
  }

  // --------------------------------------------------
  // CANCEL BOOKING
  // --------------------------------------------------

  const handleCancelBooking = async (bookingId) => {
    const confirmed = window.confirm(
      'Are you sure you want to cancel this booking?'
    )

    if (!confirmed) {
      return
    }

    try {
      const token = getToken()

      const response = await fetch(
        `http://localhost:5000/api/bookings/${bookingId}/cancel`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        alert(data.message || 'Failed to cancel booking')
        return
      }

      alert('Booking cancelled successfully.')

      await fetchMyBookings()
    } catch (error) {
      console.error(error)
      alert('Unable to cancel booking')
    }
  }

  // --------------------------------------------------
  // TODAY
  // --------------------------------------------------

  const today = new Date()
    .toISOString()
    .split('T')[0]

  // --------------------------------------------------
  // UI
  // --------------------------------------------------

  return (
    <div className="dashboard-page">

      {/* NAVBAR */}

      <nav className="dashboard-navbar">

        <div className="logo">
          UniCam<span>Flow</span>
        </div>

        <button
          className="back-dashboard-btn"
          onClick={() => navigate('/dashboard')}
        >
          ← Dashboard
        </button>

      </nav>

      <main className="dashboard-content">

        {/* HEADER */}

        <section className="welcome-section">

          <div>

            <p className="dashboard-eyebrow">
              CAMPUS RESOURCES
            </p>

            <h1>
              Resource Booking
            </h1>

            <p>
              Check campus resource availability and submit
              a booking request.
            </p>

          </div>

        </section>

        {/* BOOKING FORM */}

        <section className="booking-section">

          <div className="section-header">

            <div>

              <h2>
                Book a Resource
              </h2>

              <p>
                Select the resource, date and time you need.
              </p>

            </div>

          </div>

          {loadingResources ? (

            <div className="empty-requests">
              <div className="empty-icon">
                ⏳
              </div>

              <h3>
                Loading resources...
              </h3>
            </div>

          ) : resources.length === 0 ? (

            <div className="empty-requests">

              <div className="empty-icon">
                🏢
              </div>

              <h3>
                No resources available
              </h3>

              <p>
                There are currently no bookable resources available.
              </p>

            </div>

          ) : (

            <form
              className="request-form"
              onSubmit={handleSubmit}
            >

              {/* RESOURCE */}

              <div className="form-group">

                <label htmlFor="resource_id">
                  Resource
                </label>

                <select
                  id="resource_id"
                  name="resource_id"
                  value={formData.resource_id}
                  onChange={handleChange}
                  required
                >

                  <option value="" disabled>
                    Select Resource
                  </option>

                  {resources.map((resource) => (

                    <option
                      key={resource.resource_id}
                      value={resource.resource_id}
                    >
                      {resource.resource_name}
                      {resource.location
                        ? ` — ${resource.location}`
                        : ''}
                    </option>

                  ))}

                </select>

              </div>

              {/* RESOURCE INFO */}

              {formData.resource_id && (

                <div className="booking-resource-info">

                  {(() => {

                    const selectedResource =
                      resources.find(
                        (resource) =>
                          String(resource.resource_id) ===
                          String(formData.resource_id)
                      )

                    if (!selectedResource) {
                      return null
                    }

                    return (
                      <>
                        <strong>
                          {selectedResource.resource_name}
                        </strong>

                        <span>
                          {selectedResource.resource_type}
                        </span>

                        {selectedResource.location && (
                          <span>
                            📍 {selectedResource.location}
                          </span>
                        )}

                        {selectedResource.capacity && (
                          <span>
                            👥 Capacity: {selectedResource.capacity}
                          </span>
                        )}
                      </>
                    )

                  })()}

                </div>

              )}

              {/* DATE */}

              <div className="form-group">

                <label htmlFor="booking_date">
                  Booking Date
                </label>

                <input
                  id="booking_date"
                  name="booking_date"
                  type="date"
                  min={today}
                  value={formData.booking_date}
                  onChange={handleChange}
                  required
                />

              </div>

              {/* TIME */}

              <div className="booking-time-grid">

                <div className="form-group">

                  <label htmlFor="start_time">
                    Start Time
                  </label>

                  <input
                    id="start_time"
                    name="start_time"
                    type="time"
                    value={formData.start_time}
                    onChange={handleChange}
                    required
                  />

                </div>

                <div className="form-group">

                  <label htmlFor="end_time">
                    End Time
                  </label>

                  <input
                    id="end_time"
                    name="end_time"
                    type="time"
                    value={formData.end_time}
                    onChange={handleChange}
                    required
                  />

                </div>

              </div>

              {/* PURPOSE */}

              <div className="form-group">

                <label htmlFor="purpose">
                  Purpose
                </label>

                <input
                  id="purpose"
                  name="purpose"
                  type="text"
                  maxLength="255"
                  placeholder="e.g. Teachers' Day celebration"
                  value={formData.purpose}
                  onChange={handleChange}
                  required
                />

              </div>

              {/* PARTICIPANTS */}

              <div className="form-group">

                <label htmlFor="participants">
                  Number of Participants
                </label>

                <input
                  id="participants"
                  name="participants"
                  type="number"
                  min="1"
                  placeholder="e.g. 60"
                  value={formData.participants}
                  onChange={handleChange}
                />

              </div>

              {/* SUBMIT */}

              <div className="request-form-actions">

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={resetForm}
                >
                  Clear
                </button>

                <button
                  type="submit"
                  className="primary-btn"
                  disabled={submitting}
                >
                  {submitting
                    ? 'Submitting...'
                    : 'Submit Booking Request'}
                </button>

              </div>

            </form>

          )}

        </section>

        {/* MY BOOKINGS */}

        <section className="requests-section">

          <div className="section-header">

            <div>

              <h2>
                My Bookings
              </h2>

              <p>
                Track your resource booking requests.
              </p>

            </div>

          </div>

          {loadingBookings ? (

            <div className="empty-requests">

              <div className="empty-icon">
                ⏳
              </div>

              <h3>
                Loading bookings...
              </h3>

            </div>

          ) : bookings.length === 0 ? (

            <div className="empty-requests">

              <div className="empty-icon">
                📅
              </div>

              <h3>
                No bookings yet
              </h3>

              <p>
                Your submitted booking requests will appear here.
              </p>

            </div>

          ) : (

            <div className="requests-list">

              {bookings.map((booking) => (

                <div
                  className="request-card"
                  key={booking.booking_id}
                >

                  <div className="request-card-top">

                    <div>

                      <span className="request-id">
                        UCF-B{booking.booking_id}
                      </span>

                      <h3>
                        {booking.resource_name}
                      </h3>

                    </div>

                    <span
                      className={`request-status status-${booking.status}`}
                    >
                      {booking.status
                        .replace('_', ' ')
                        .replace(/\b\w/g, (letter) =>
                          letter.toUpperCase()
                        )}
                    </span>

                  </div>

                  <p className="request-description">
                    {booking.purpose}
                  </p>

                  <div className="request-meta">

                    <span>
                      📅 {String(booking.booking_date).slice(0, 10)}
                    </span>

                    <span>
                      ⏰{' '}
                      {booking.start_time?.slice(0, 5)}
                      {' – '}
                      {booking.end_time?.slice(0, 5)}
                    </span>

                    {booking.location && (
                      <span>
                        📍 {booking.location}
                      </span>
                    )}

                    {booking.participants && (
                      <span>
                        👥 {booking.participants}
                      </span>
                    )}

                  </div>

                  {booking.remarks && (

                    <div className="booking-remarks">
                      <strong>
                        Remarks:
                      </strong>{' '}
                      {booking.remarks}
                    </div>

                  )}

                  {(
                    booking.status === 'pending' ||
                    booking.status === 'approved'
                  ) && (

                    <button
                      className="cancel-booking-btn"
                      onClick={() =>
                        handleCancelBooking(
                          booking.booking_id
                        )
                      }
                    >
                      Cancel Booking
                    </button>

                  )}

                </div>

              ))}

            </div>

          )}

        </section>

      </main>

    </div>
  )
}

export default ResourceBooking