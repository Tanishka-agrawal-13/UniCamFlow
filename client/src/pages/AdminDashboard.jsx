
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'
import '../AdminPanel.css'

const API = 'https://unicamflow.onrender.com/api'

function AdminDashboard({ user, onLogout }) {
  const navigate = useNavigate()

  const [theme, setTheme] = useState(
    localStorage.getItem('unicamflow-theme') || 'light'
  )

  const [profile, setProfile] = useState(user || {})

  const [stats, setStats] = useState({
    total_students: 0,
    total_staff: 0,
    pending_service_requests: 0,
    pending_maintenance_tickets: 0,
    total_resources: 0
  })

  const [loading, setLoading] = useState(true)
  const [, setProfileLoading] = useState(true)
  const [error, setError] = useState('')

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('unicamflow-theme', theme)
  }, [theme])

  useEffect(() => {
    let cancelled = false

    const fetchDashboardData = async () => {
      try {
        const response = await fetch(
          `${API}/admin/dashboard/stats`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Failed to load dashboard')
        }

        if (!cancelled) {
          setStats(data.stats || {})
        }
      } catch (err) {
        if (!cancelled) setError(err.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    const fetchProfile = async () => {
      try {
        const response = await fetch(
          `${API}/profile`,
          {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load profile')
        }

        if (!cancelled && data.profile) {
          setProfile((prev) => ({
            ...prev,
            ...data.profile
          }))
        }
      } catch (err) {
        console.error('Admin profile error:', err)
      } finally {
        if (!cancelled) setProfileLoading(false)
      }
    }

    fetchDashboardData()
    fetchProfile()

    return () => {
      cancelled = true
    }
  }, [token])

  const cards = [
    {
      title: 'Student Management',
      value: stats.total_students,
      description: 'Add, edit and manage student accounts.',
      action: 'Manage Students',
      path: '/admin/students',
      icon: '🎓'
    },
    {
      title: 'Faculty & Staff',
      value: stats.total_staff,
      description: 'Manage faculty and staff accounts.',
      action: 'Manage Faculty',
      path: '/admin/faculty',
      icon: '👩‍🏫'
    },
    {
      title: 'Academic Management',
      value: null,
      description: 'Manage academic departments and programs.',
      action: 'Manage Academics',
      path: '/admin/academic-management',
      icon: '📚'
    },
    {
      title: 'Service Requests',
      value: stats.pending_service_requests,
      description: 'Review and process student requests.',
      action: 'Manage Requests',
      path: '/admin/service-requests',
      icon: '📩'
    },
    {
      title: 'Maintenance',
      value: stats.pending_maintenance_tickets,
      description: 'Manage campus maintenance tickets.',
      action: 'Manage Maintenance',
      path: '/admin/maintenance',
      icon: '🛠️'
    },
    {
      title: 'Resource Management',
      value: stats.total_resources,
      description: 'Manage rooms and campus facilities.',
      action: 'Manage Resources',
      path: '/admin/resources',
      icon: '🏢'
    }
  ]

  const profileImage = profile.profile_image
    ? `${API.replace('/api', '')}/uploads/profile/${profile.profile_image}`
    : null

  const initials = (profile.name || user?.name || 'Admin')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  return (
    <div className="dashboard-page">
      <nav className="dashboard-navbar">
        <div className="logo">
          UniCam<span>Flow</span>
        </div>

        <div className="dashboard-nav-right">
          <button
            className="theme-toggle"
            onClick={() =>
              setTheme(theme === 'light' ? 'dark' : 'light')
            }
            aria-label="Toggle theme"
            title="Change theme"
          >
            {theme === 'light' ? '🌙' : '☀️'}
          </button>

          <button
            className="theme-toggle"
            onClick={() => navigate('/notifications')}
            aria-label="Notifications"
            title="Notifications"
          >
            🔔
          </button>

          <button
            className="theme-toggle"
            onClick={() => navigate('/profile-settings')}
            aria-label="My Profile"
            title="My Profile"
          >
            👤
          </button>

          <span className="user-name">{profile.name || user?.name}</span>

          <button className="logout-btn" onClick={onLogout}>
            Logout
          </button>
        </div>
      </nav>

      <main className="dashboard-content admin-dashboard-content">

        <section className="welcome-section">
          <div>
            <p className="dashboard-eyebrow">ADMINISTRATION PANEL</p>
            <h1>Welcome, {profile.name || user?.name}</h1>
            <p>
              Manage your institution's campus operations from one place.
            </p>
          </div>
        </section>

        {/* ADMIN PROFILE CARD */}
        <section
          className="admin-profile-card"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '22px',
            padding: '24px',
            marginBottom: '28px',
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-sm)',
            flexWrap: 'wrap'
          }}
        >
          <div
            style={{
              width: '90px',
              height: '90px',
              minWidth: '90px',
              borderRadius: '50%',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--bg-soft)',
              color: 'var(--accent)',
              fontSize: '28px',
              fontWeight: '700'
            }}
          >
            {profileImage ? (
              <img
                src={profileImage}
                alt="Admin profile"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover'
                }}
              />
            ) : (
              initials
            )}
          </div>

          <div style={{ flex: 1, minWidth: '200px' }}>
            <p className="dashboard-eyebrow">ADMIN PROFILE</p>

            <h2 style={{ margin: '5px 0 8px' }}>
              {profile.name || user?.name || 'Administrator'}
            </h2>

            <p style={{ margin: '4px 0', color: 'var(--text-secondary)' }}>
              {profile.email || user?.email || 'Email not available'}
            </p>

            <p style={{ margin: '4px 0', color: 'var(--text-secondary)' }}>
              Role: {profile.role || user?.role || 'Admin'}
            </p>

            {(profile.institution_name || user?.institution_name) && (
              <p style={{ margin: '4px 0', color: 'var(--text-secondary)' }}>
                Institution: {profile.institution_name || user?.institution_name}
              </p>
            )}
          </div>

          <button
            className="admin-primary-btn"
            onClick={() => navigate('/profile-settings')}
          >
            Edit Profile
          </button>
        </section>

        {/* DASHBOARD STATISTICS */}
        <section className="admin-stats-grid">
          <div className="admin-stat-card">
            <span>Total Students</span>
            <strong>{loading ? '...' : stats.total_students}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Faculty / Staff</span>
            <strong>{loading ? '...' : stats.total_staff}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Pending Requests</span>
            <strong>
              {loading ? '...' : stats.pending_service_requests}
            </strong>
          </div>

          <div className="admin-stat-card">
            <span>Pending Maintenance</span>
            <strong>
              {loading ? '...' : stats.pending_maintenance_tickets}
            </strong>
          </div>

          <div className="admin-stat-card">
            <span>Total Resources</span>
            <strong>{loading ? '...' : stats.total_resources}</strong>
          </div>
        </section>

        {error && <p className="admin-error">{error}</p>}

        {/* MANAGEMENT MODULES */}
        <section>
          <div className="admin-page-heading">
            <div>
              <p className="dashboard-eyebrow">CAMPUS OPERATIONS</p>
              <h2>Management Modules</h2>
              <p>Access and manage different areas of your institution.</p>
            </div>
          </div>

          <div className="admin-module-grid">
            {cards.map((card) => (
              <article className="admin-module-card" key={card.title}>
                <div className="admin-module-icon">{card.icon}</div>

                <h3>{card.title}</h3>

                <p className="admin-module-count">
                 {loading ? 'Loading...' : card.value === null ? 'Academic Setup' : `${card.value} records`}
                </p>

                <p>{card.description}</p>

                <button onClick={() => navigate(card.path)}>
                  {card.action} →
                </button>
              </article>
            ))}
          </div>
        </section>

      </main>
    </div>
  )
}

export default AdminDashboard
