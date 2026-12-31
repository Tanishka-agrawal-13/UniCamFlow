
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'

import AdminDashboard from './AdminDashboard'
import StaffDashboard from './StaffDashboard'
import FacultyDashboard from './FacultyDashboard'

function Dashboard() {
  const navigate = useNavigate()

  const [user, setUser] = useState(() => {
    const storedUser =
      localStorage.getItem('user') ||
      sessionStorage.getItem('user')

    const token =
      localStorage.getItem('token') ||
      sessionStorage.getItem('token')

    if (!token || !storedUser) return null

    try {
      return JSON.parse(storedUser)
    } catch {
      localStorage.removeItem('user')
      sessionStorage.removeItem('user')
      return null
    }
  })

  const [unreadCount, setUnreadCount] = useState(0)

  const [theme, setTheme] = useState(
    localStorage.getItem('unicamflow-theme') || 'light'
  )

  // Fetch fresh user details from backend
  useEffect(() => {
    const token =
      localStorage.getItem('token') ||
      sessionStorage.getItem('token')

    if (!token) {
      navigate('/login')
      return
    }

    const fetchUser = async () => {
      try {
        const response = await fetch(
          'http://localhost:5000/api/auth/me',
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )

        if (!response.ok) {
          throw new Error('Unable to fetch user details')
        }

        const data = await response.json()

        if (data.user) {
          setUser(data.user)

          if (localStorage.getItem('token')) {
            localStorage.setItem(
              'user',
              JSON.stringify(data.user)
            )
          } else {
            sessionStorage.setItem(
              'user',
              JSON.stringify(data.user)
            )
          }
        }
      } catch (error) {
        console.error('User details error:', error)
      }
    }

    fetchUser()
  }, [navigate])

  useEffect(() => {
    if (!user) {
      navigate('/login')
    }
  }, [user, navigate])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('unicamflow-theme', theme)
  }, [theme])

  useEffect(() => {
    const token =
      localStorage.getItem('token') ||
      sessionStorage.getItem('token')

    if (!token) return

    const fetchUnreadCount = async () => {
      try {
        const response = await fetch(
          'http://localhost:5000/api/notifications/unread-count',
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )

        if (!response.ok) {
          throw new Error('Failed to fetch unread count')
        }

        const data = await response.json()
        setUnreadCount(Number(data.unread_count) || 0)
      } catch (error) {
        console.error('Unread count error:', error)
      }
    }

    fetchUnreadCount()
  }, [])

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

  if (user.role === 'admin') {
    return (
      <AdminDashboard
        user={user}
        onLogout={handleLogout}
      />
    )
  }

  if (user.role === 'staff' && user.is_faculty) {
    return (
      <FacultyDashboard
        user={user}
        onLogout={handleLogout}
        theme={theme}
        onThemeToggle={handleThemeToggle}
        unreadCount={unreadCount}
      />
    )
  }

  if (user.role === 'staff') {
    return (
      <StaffDashboard
        user={user}
        onLogout={handleLogout}
        theme={theme}
        onThemeToggle={handleThemeToggle}
        unreadCount={unreadCount}
      />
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
            onClick={handleThemeToggle}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? '🌙' : '☀️'}
          </button>

          <span className="user-name">{user.name}</span>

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

            <h1>Welcome, {user.name} 👋</h1>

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
              <strong>Email:</strong> {user.email}
            </p>

            <p>
              <strong>Role:</strong> {user.role}
            </p>

            <p>
              <strong>Academic Department:</strong>{' '}
              {user.academic_department_name || 'Not assigned'}
            </p>

            <p>
              <strong>Academic Program:</strong>{' '}
              {user.program_name || 'Not assigned'}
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
            <h3>
              Notifications
              {unreadCount > 0 && (
                <span className="notification-count-badge">
                  {unreadCount}
                </span>
              )}
            </h3>
            <p>
              Stay updated about your requests and bookings.
            </p>
            <button onClick={() => navigate('/notifications')}>
              View Notifications →
            </button>
          </div>
        </section>
      </main>
    </div>
  )
}

export default Dashboard
