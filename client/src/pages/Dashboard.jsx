import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'

function Dashboard() {
  const navigate = useNavigate()

  const [user, setUser] = useState(null)

  const [theme, setTheme] = useState(
    localStorage.getItem('unicamflow-theme') || 'light'
  )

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

    setUser(JSON.parse(storedUser))
  }, [navigate])

useEffect(() => {
  document.documentElement.setAttribute(
    'data-theme',
    theme
  )

  localStorage.setItem(
    'unicamflow-theme',
    theme
  )
}, [theme])

  const handleThemeToggle = () => {
    setTheme((currentTheme) =>
      currentTheme === 'light' ? 'dark' : 'light'
    )
  }

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')

    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')

    navigate('/login')
  }

  if (!user) {
    return <div>Loading...</div>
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
            onClick={handleThemeToggle}
            aria-label="Toggle theme"
          >
           {theme === 'light'
             ? '🌙'
             : theme === 'dark'
               ? '☀️'
               : '🎨'
           }
          </button>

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

        <section className="welcome-section">

          <div>
            <p className="dashboard-eyebrow">
              STUDENT DASHBOARD
            </p>

            <h1>
              Welcome, {user.name} 👋
            </h1>

            <p>
              Manage your campus services from one place.
            </p>
          </div>

        </section>

        <section className="profile-card">

          <div className="profile-avatar">
            {user.name.charAt(0).toUpperCase()}
          </div>

          <div className="profile-info">

            <h2>{user.name}</h2>

            <p>
              <strong>Student ID:</strong>{' '}
              {user.student_id || 'Not assigned'}
            </p>

            <p>
              <strong>Email:</strong>{' '}
              {user.email}
            </p>

            <p>
              <strong>Role:</strong>{' '}
              {user.role}
            </p>

          </div>

          <button
             className="profile-btn"
             onClick={() => navigate('/profile-settings')}
          >
            View Profile
          </button>
        </section>

        <section className="dashboard-cards">

          <div className="dashboard-card">
            <div className="card-icon">🎫</div>

            <h3>Service Requests</h3>

            <p>
              Submit and track your campus service requests.
            </p>

            <button onClick={() => navigate('/service-requests')}>
              View Requests →
            </button> 
          </div>

          <div className="dashboard-card">
            <div className="card-icon">📅</div>

            <h3>Resource Booking</h3>

            <p>
              Check availability and book campus resources.
            </p>

            <button onClick={() => navigate('/resource-booking')}>
              Book a Resource →
            </button>
          </div>

          <div className="dashboard-card">
            <div className="card-icon">🛠️</div>

            <h3>Maintenance</h3>

            <p>
              Report problems with rooms or campus facilities.
            </p>
        
            <button onClick={() => navigate('/maintenance')}>
             Report Issue →
            </button>
          </div>

          <div className="dashboard-card">
            <div className="card-icon">🔔</div>

            <h3>Notifications</h3>

            <p>
              Stay updated about your requests and bookings.
            </p>

            <button>
              View Notifications →
            </button>
          </div>

        </section>

      </main>

    </div>
  )
}

export default Dashboard