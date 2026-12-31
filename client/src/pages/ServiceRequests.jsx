import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'

function ServiceRequests() {
  const navigate = useNavigate()

  const [user, setUser] = useState(null)
  const [showForm, setShowForm] = useState(false)

  const [departments, setDepartments] = useState([])
  const [categories, setCategories] = useState([])

  const [loadingDepartments, setLoadingDepartments] = useState(false)
  const [loadingCategories, setLoadingCategories] = useState(false)

  const [requests, setRequests] = useState([])
  const [loadingRequests, setLoadingRequests] = useState(false)

  const [formData, setFormData] = useState({
    department: '',
    category: '',
    subject: '',
    description: '',
    priority: 'medium'
  })

  // --------------------------------------------------
  // AUTHENTICATION
  // --------------------------------------------------

  useEffect(() => {
    const storedUser =
      localStorage.getItem('user') ||
      sessionStorage.getItem('user')

    const token =
      localStorage.getItem('token') ||
      sessionStorage.getItem('token')

    if (!token || !storedUser) {
      navigate('/login')
      return
    }

    try {
      setUser(JSON.parse(storedUser))
    } catch (error) {
      console.error('Failed to read user data:', error)
      navigate('/login')
    }
  }, [navigate])

  // --------------------------------------------------
  // FETCH DEPARTMENTS
  // --------------------------------------------------

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        setLoadingDepartments(true)

        const token =
          localStorage.getItem('token') ||
          sessionStorage.getItem('token')

        const response = await fetch(
          'http://localhost:5000/api/service-requests/departments',
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )

        const data = await response.json()

        if (!response.ok) {
          alert(data.message || 'Failed to load departments')
          return
        }

        setDepartments(data.departments || [])
      } catch (error) {
        console.error(error)
        alert('Unable to load departments')
      } finally {
        setLoadingDepartments(false)
      }
    }

    fetchDepartments()
  }, [])

  // --------------------------------------------------
  // FETCH MY REQUESTS
  // --------------------------------------------------

  const fetchMyRequests = async () => {
    try {
      setLoadingRequests(true)

      const token =
        localStorage.getItem('token') ||
        sessionStorage.getItem('token')

      const response = await fetch(
        'http://localhost:5000/api/service-requests/my',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        alert(data.message || 'Failed to load service requests')
        return
      }

      setRequests(data.requests || [])
    } catch (error) {
      console.error(error)
      alert('Unable to load service requests')
    } finally {
      setLoadingRequests(false)
    }
  }

  useEffect(() => {
    fetchMyRequests()
  }, [])

  // --------------------------------------------------
  // FORM CHANGE
  // --------------------------------------------------

  const handleChange = async (e) => {
    const { name, value } = e.target

    setFormData((current) => ({
      ...current,
      [name]: value
    }))

    // When department changes, load its categories
    if (name === 'department') {
      setFormData((current) => ({
        ...current,
        department: value,
        category: ''
      }))

      setCategories([])

      if (!value) {
        return
      }

      try {
        setLoadingCategories(true)

        const token =
          localStorage.getItem('token') ||
          sessionStorage.getItem('token')

        const response = await fetch(
          `http://localhost:5000/api/service-requests/categories?department_id=${value}`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )

const data = await response.json()

if (!response.ok) {
  alert(data.message || 'Failed to load categories')
  return
}

const categoryList = data.categories || []

const sortedCategories = [
  ...categoryList.filter(
    (category) =>
      category.category_name !== 'Other / Not Listed'
  ),
  ...categoryList.filter(
    (category) =>
      category.category_name === 'Other / Not Listed'
  )
]

setCategories(sortedCategories)

} catch (error) {

  console.error(error)
  alert('Unable to load service categories')

} finally {

  setLoadingCategories(false)

   }  
  }
}

  // --------------------------------------------------
  // CANCEL / RESET FORM
  // --------------------------------------------------

  const handleCancel = () => {
    setShowForm(false)

    setFormData({
      department: '',
      category: '',
      subject: '',
      description: '',
      priority: 'medium'
    })

    setCategories([])
  }

  // --------------------------------------------------
  // SUBMIT REQUEST
  // --------------------------------------------------

  const handleSubmit = async (e) => {
    e.preventDefault()

    try {
      const token =
        localStorage.getItem('token') ||
        sessionStorage.getItem('token')

      const response = await fetch(
        'http://localhost:5000/api/service-requests',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            department_id: formData.department,
            category_id: formData.category,
            subject: formData.subject,
            description: formData.description,
            priority: formData.priority
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        alert(data.message || 'Failed to create request')
        return
      }

      alert(
        `Request submitted successfully!\nRequest ID: UCF-${data.request_id}`
      )

      // Refresh request list
      await fetchMyRequests()

      // Close and reset form
      handleCancel()
    } catch (error) {
      console.error(error)

      alert(
        'Unable to connect to the server. Please try again.'
      )
    }
  }

  // --------------------------------------------------
  // LOGOUT
  // --------------------------------------------------

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')

    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')

    navigate('/login')
  }

  // --------------------------------------------------
  // LOADING
  // --------------------------------------------------

  if (!user) {
    return <div>Loading...</div>
  }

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

        <div className="dashboard-nav-right">

          <span className="user-name">
            {user.name}
          </span>

          <button
            className="logout-btn"
            onClick={handleLogout}
          >
            Logout
          </button>

        </div>

      </nav>

      <main className="dashboard-content">

        {!showForm ? (

          <>
            {/* PAGE HEADER */}

            <section className="welcome-section">

              <div>

                <p className="dashboard-eyebrow">
                  CAMPUS SERVICES
                </p>

                <h1>
                  Service Requests
                </h1>

                <p>
                  Submit a request and track its progress from one place.
                </p>

                <button
                  className="back-dashboard-btn"
                  onClick={() => navigate('/dashboard')}
                >
                  ← Back to Dashboard
                </button>

              </div>

              <button
                className="primary-btn"
                onClick={() => setShowForm(true)}
              >
                + New Request
              </button>

            </section>

            {/* SUMMARY */}

            <section className="request-summary">

              <div className="summary-card">
                <span>All Requests</span>
                <strong>
                  {requests.length}
                </strong>
              </div>

              <div className="summary-card">
                <span>Pending</span>
                <strong>
                  {
                    requests.filter(
                      (request) =>
                        request.status === 'submitted' ||
                        request.status === 'assigned'
                    ).length
                  }
                </strong>
              </div>

              <div className="summary-card">
                <span>In Progress</span>
                <strong>
                  {
                    requests.filter(
                      (request) =>
                        request.status === 'in_progress'
                    ).length
                  }
                </strong>
              </div>

              <div className="summary-card">
                <span>Resolved</span>
                <strong>
                  {
                    requests.filter(
                      (request) =>
                        request.status === 'resolved'
                    ).length
                  }
                </strong>
              </div>

            </section>

            {/* REQUEST LIST */}

            <section className="requests-section">

              <div className="section-header">

                <div>

                  <h2>
                    My Requests
                  </h2>

                  <p>
                    Requests submitted by you will appear here.
                  </p>

                </div>

              </div>

              {loadingRequests ? (

                <div className="empty-requests">

                  <div className="empty-icon">
                    ⏳
                  </div>

                  <h3>
                    Loading requests...
                  </h3>

                  <p>
                    Please wait while we fetch your requests.
                  </p>

                </div>

              ) : requests.length === 0 ? (

                <div className="empty-requests">

                  <div className="empty-icon">
                    🎫
                  </div>

                  <h3>
                    No service requests yet
                  </h3>

                  <p>
                    Need help with a campus service?
                    Create your first request.
                  </p>

                  <button
                    className="primary-btn"
                    onClick={() => setShowForm(true)}
                  >
                    Create Request
                  </button>

                </div>

              ) : (

                <div className="requests-list">

                  {requests.map((request) => (

                    <div
                      className="request-card"
                      key={request.request_id}
                    >

                      <div className="request-card-top">

                        <div>

                          <span className="request-id">
                            UCF-{request.request_id}
                          </span>

                          <h3>
                            {request.subject}
                          </h3>

                        </div>

                        <span
                          className={`request-status status-${request.status}`}
                        >
                          {request.status
                            .replace('_', ' ')
                            .replace(/\b\w/g, (letter) =>
                              letter.toUpperCase()
                            )}
                        </span>

                      </div>

                      <p className="request-description">
                        {request.description}
                      </p>

                      <div className="request-meta">

                        <span>
                          🏢 {request.department_name}
                        </span>

                        <span>
                          📂 {request.category_name}
                        </span>

                        <span>
                          ⚡ {request.priority}
                        </span>

                        <span>
                          📅{' '}
                          {new Date(
                            request.created_at
                          ).toLocaleDateString()}
                        </span>

                      </div>


{request.updates?.length > 0 && (
  <div className="request-update-history">
    <h4>Request Update History</h4>

    {request.updates.map((update) => (
      <div
        className="request-update-item"
        key={update.update_id}
      >
        <p>
          <strong>
            {update.updated_by || 'Staff'}
          </strong>
        </p>

        <small>
          {new Date(update.created_at).toLocaleString()}
        </small>

        <p>
          Status: {update.status?.replaceAll('_', ' ')}
        </p>

        {update.remarks && (
          <p>{update.remarks}</p>
        )}
      </div>
    ))}
  </div>
)}


                    </div>

                  ))}

                </div>

              )}

            </section>
          </>

        ) : (

          /* NEW REQUEST FORM */

          <section className="request-form-section">

            <div className="request-form-header">

              <div>

                <p className="dashboard-eyebrow">
                  NEW SERVICE REQUEST
                </p>

                <h1>
                  Create a Request
                </h1>

                <p>
                  Tell us what you need help with.
                </p>

              </div>

              <button
                className="back-dashboard-btn"
                onClick={handleCancel}
              >
                ← Back
              </button>

            </div>

            <form
              className="request-form"
              onSubmit={handleSubmit}
            >

              {/* DEPARTMENT */}

              <div className="form-group">

                <label htmlFor="department">
                  Department
                </label>

                <select
                  id="department"
                  name="department"
                  value={formData.department}
                  onChange={handleChange}
                  required
                >

                  <option value="" disabled>
                    {loadingDepartments
                      ? 'Loading departments...'
                      : 'Select Department'}
                  </option>

                  {departments.map((department) => (

                    <option
                      key={department.department_id}
                      value={department.department_id}
                    >
                      {department.department_name}
                    </option>

                  ))}

                </select>

              </div>

              {/* CATEGORY */}

              <div className="form-group">

                <label htmlFor="category">
                  Service Category
                </label>

                <select
                  id="category"
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  required
                  disabled={
                    !formData.department ||
                    loadingCategories
                  }
                >

                  <option value="" disabled>
                    {loadingCategories
                      ? 'Loading categories...'
                      : !formData.department
                        ? 'Select Department First'
                        : 'Select Service Category'}
                  </option>

                  {categories.map((category) => (

                    <option
                      key={category.category_id}
                      value={category.category_id}
                    >
                      {category.category_name}
                    </option>

                  ))}

                </select>

              </div>

              {/* SUBJECT */}

              <div className="form-group">

                <label htmlFor="subject">
                  Subject
                </label>

                <input
                  id="subject"
                  name="subject"
                  type="text"
                  placeholder="Briefly describe your request"
                  value={formData.subject}
                  onChange={handleChange}
                  maxLength="200"
                  required
                />

              </div>

              {/* DESCRIPTION */}

              <div className="form-group">

                <label htmlFor="description">
                  Description
                </label>

                <textarea
                  id="description"
                  name="description"
                  rows="6"
                  placeholder="Explain your request in detail..."
                  value={formData.description}
                  onChange={handleChange}
                  required
                />

              </div>

              {/* PRIORITY */}

              <div className="form-group">

                <label htmlFor="priority">
                  Priority
                </label>

                <select
                  id="priority"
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

              {/* ACTIONS */}

              <div className="request-form-actions">

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={handleCancel}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-btn"
                >
                  Submit Request
                </button>

              </div>

            </form>

          </section>

        )}

      </main>

    </div>
  )
}

export default ServiceRequests