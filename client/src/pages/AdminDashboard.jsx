import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AdminLayout from '../components/AdminLayout'
import '../App.css'
import '../AdminPanel.css'

const API_BASE_URL = 'https://unicamflow.onrender.com'
const API = `${API_BASE_URL}/api`

function getInitials(name) {
  if (!name || typeof name !== 'string') return 'A'

  const parts = name.trim().split(/\s+/).filter(Boolean)

  if (parts.length === 0) return 'A'
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase()

  return (
    parts[0].charAt(0) +
    parts[parts.length - 1].charAt(0)
  ).toUpperCase()
}

function formatRoleLabel(role) {
  if (!role) return 'Administrator'
  if (String(role).toLowerCase() === 'admin') return 'Administrator'
  return String(role)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function AdminDashboard({ user, onLogout, theme, onThemeToggle, unreadCount }) {
  const navigate = useNavigate()

  const [avatarFailed, setAvatarFailed] = useState(false)
  const [profile, setProfile] = useState(user || {})

  const [stats, setStats] = useState({
    total_students: 0,
    total_staff: 0,
    pending_service_requests: 0,
    pending_maintenance_tickets: 0,
    total_resources: 0
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const handleRetryStats = () => {
    setLoading(true)
    setError('')
    setReloadKey((k) => k + 1)
  }

  useEffect(() => {
    let cancelled = false

    const fetchDashboardStats = async () => {
      if (!token) {
        if (!cancelled) setLoading(false)
        return
      }

      try {
        const response = await fetch(`${API}/admin/dashboard/stats`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        })

        const data = await response.json()

        if (response.status === 401) {
          onLogout?.()
          return
        }

        if (!response.ok) {
          throw new Error(data.message || 'Failed to load dashboard statistics')
        }

        if (!cancelled && data.stats) {
          setStats({
            total_students: Number(data.stats.total_students) || 0,
            total_staff: Number(data.stats.total_staff) || 0,
            pending_service_requests:
              Number(data.stats.pending_service_requests) || 0,
            pending_maintenance_tickets:
              Number(data.stats.pending_maintenance_tickets) || 0,
            total_resources: Number(data.stats.total_resources) || 0
          })
          setError('')
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Unable to connect to the server.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    fetchDashboardStats()

    return () => {
      cancelled = true
    }
  }, [token, onLogout, reloadKey])

  useEffect(() => {
    if (!token) return

    let cancelled = false

    const fetchProfile = async () => {
      try {
        const response = await fetch(`${API}/profile`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.message || 'Unable to load profile')
        }

        if (!cancelled && data.profile) {
          setProfile((prev) => ({
            ...prev,
            ...data.profile
          }))
          setAvatarFailed(false)
        }
      } catch (err) {
        console.error('Admin profile error:', err)
      }
    }

    fetchProfile()

    return () => {
      cancelled = true
    }
  }, [token])

  const displayName = profile.name || user?.name || 'Administrator'
  const email = profile.email || user?.email || 'Email not available'
  const roleLabel = formatRoleLabel(profile.role || user?.role || 'admin')
  const institutionName =
    profile.institution_name || user?.institution_name || ''

  const profileImage =
    profile.profile_image && !avatarFailed
      ? `${API_BASE_URL}/uploads/profile/${profile.profile_image}`
      : null

  const initials = getInitials(displayName)

  const statCards = [
    {
      label: 'Total Students',
      value: stats.total_students,
      icon: 'groups',
      tone: 'accent',
      spanSm: false
    },
    {
      label: 'Faculty / Staff',
      value: stats.total_staff,
      icon: 'badge',
      tone: 'accent',
      spanSm: false
    },
    {
      label: 'Pending Requests',
      value: stats.pending_service_requests,
      icon: 'hourglass_top',
      tone: 'warning',
      spanSm: false
    },
    {
      label: 'Pending Maintenance',
      value: stats.pending_maintenance_tickets,
      icon: 'build',
      tone: 'accent',
      spanSm: false
    },
    {
      label: 'Total Resources',
      value: stats.total_resources,
      icon: 'meeting_room',
      tone: 'success',
      spanSm: true
    }
  ]

  const modules = [
    {
      title: 'Student Management',
      value: stats.total_students,
      description: 'Add, edit and manage student accounts.',
      action: 'Manage Students',
      path: '/admin/students',
      icon: 'school'
    },
    {
      title: 'Faculty & Staff',
      value: stats.total_staff,
      description: 'Manage faculty and staff accounts.',
      action: 'Manage Faculty',
      path: '/admin/faculty',
      icon: 'supervisor_account'
    },
    {
      title: 'Academic Management',
      value: null,
      description: 'Manage academic departments and programs.',
      action: 'Manage Academics',
      path: '/admin/academic-management',
      icon: 'menu_book'
    },
    {
      title: 'Service Requests',
      value: stats.pending_service_requests,
      description: 'Review and process student requests.',
      action: 'Manage Requests',
      path: '/admin/service-requests',
      icon: 'assignment'
    },
    {
      title: 'Maintenance',
      value: stats.pending_maintenance_tickets,
      description: 'Manage campus maintenance tickets.',
      action: 'Manage Maintenance',
      path: '/admin/maintenance',
      icon: 'build'
    },
    {
      title: 'Resource Management',
      value: stats.total_resources,
      description: 'Manage rooms and campus facilities.',
      action: 'Manage Resources',
      path: '/admin/resources',
      icon: 'domain'
    }
  ]

  return (
    <AdminLayout
      title="Admin Dashboard"
      user={profile}
      onLogout={onLogout}
      theme={theme}
      onThemeToggle={onThemeToggle}
      unreadCount={unreadCount}
    >
      {/* Welcome Section */}
      <section aria-label="Welcome" className="ad-welcome">
        <span className="ad-eyebrow-pill">
          <span className="material-symbols-outlined" aria-hidden="true">
            admin_panel_settings
          </span>
          <span>Administration Panel</span>
        </span>
        <h1>Welcome, {displayName}</h1>
        <p>
          Manage your institution&apos;s campus operations from one place.
        </p>
      </section>

      {/* Admin Profile Card */}
      <section aria-label="Admin Profile" className="ad-profile-card">
        <div className="ad-profile-card-left">
          <div className="ad-profile-avatar">
            {profileImage ? (
              <img
                src={profileImage}
                alt={`${displayName} profile`}
                onError={() => setAvatarFailed(true)}
              />
            ) : (
              initials
            )}
          </div>

          <div className="ad-profile-info">
            <div className="ad-profile-name-row">
              <h2>{displayName}</h2>
              <span className="ad-role-badge">{roleLabel}</span>
            </div>

            <div className="ad-profile-meta">
              <span className="ad-profile-meta-item">
                <span
                  className="material-symbols-outlined"
                  aria-hidden="true"
                >
                  mail
                </span>
                <span>{email}</span>
              </span>

              {institutionName && (
                <span className="ad-profile-meta-item">
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    account_balance
                  </span>
                  <span>{institutionName}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          className="sr-btn sr-btn--primary"
          onClick={() => navigate('/profile-settings')}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            edit
          </span>
          <span>Edit Profile</span>
        </button>
      </section>

      {error && (
        <div
          className="sr-alert sr-alert--danger ad-error-banner"
          role="alert"
        >
          <span className="sr-alert-content">
            <span className="material-symbols-outlined" aria-hidden="true">
              error
            </span>
            <span>{error}</span>
          </span>
          <button
            type="button"
            className="sr-btn sr-btn--secondary sr-btn--sm"
            onClick={handleRetryStats}
          >
            Retry
          </button>
        </div>
      )}

      {/* Dashboard Statistics (5 Cards) */}
      <section aria-label="Dashboard Statistics" className="ad-section">
        <div className="ad-section-head">
          <h2>Campus Overview</h2>
        </div>

        <div className="ad-stats-grid">
          {statCards.map((stat) => (
            <article
              key={stat.label}
              className={`ad-stat-card${
                stat.spanSm ? ' ad-stat-card--span-sm' : ''
              }`}
            >
              <div className="ad-stat-top">
                <span className="ad-stat-label">{stat.label}</span>
                <span
                  className={`ad-stat-icon ad-stat-icon--${stat.tone}`}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">
                    {stat.icon}
                  </span>
                </span>
              </div>
              <p className="ad-stat-value">
                {loading ? '…' : stat.value}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Management Modules (6 Cards) */}
      <section aria-label="Management Modules" className="ad-section">
        <div className="ad-section-head">
          <h2>Management Modules</h2>
        </div>

        <div className="ad-modules-grid">
          {modules.map((card) => (
            <article className="ad-module-card" key={card.title}>
              <div className="ad-module-top">
                <div className="ad-module-head-row">
                  <span className="ad-module-icon" aria-hidden="true">
                    <span className="material-symbols-outlined">
                      {card.icon}
                    </span>
                  </span>

                  <span className="ad-module-count-pill">
                    {loading
                      ? 'Loading…'
                      : card.value === null
                        ? 'Academic Setup'
                        : `${card.value} ${card.value === 1 ? 'record' : 'records'}`}
                  </span>
                </div>

                <div className="ad-module-body">
                  <h3>{card.title}</h3>
                  <p>{card.description}</p>
                </div>
              </div>

              <button
                type="button"
                className="ad-module-btn"
                onClick={() => navigate(card.path)}
              >
                <span>{card.action}</span>
                <span
                  className="material-symbols-outlined"
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </button>
            </article>
          ))}
        </div>
      </section>
    </AdminLayout>
  )
}

export default AdminDashboard
