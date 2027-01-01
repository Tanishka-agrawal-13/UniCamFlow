import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import '../App.css'
import '../AdminPanel.css'

const API_BASE_URL = 'http://localhost:5000'
const API = `${API_BASE_URL}/api`

const ADMIN_NAV_ITEMS = [
  {
    title: 'Dashboard',
    path: '/dashboard',
    icon: 'dashboard'
  },
  {
    title: 'Student Management',
    path: '/admin/students',
    icon: 'school'
  },
  {
    title: 'Faculty & Staff',
    path: '/admin/faculty',
    icon: 'supervisor_account'
  },
  {
    title: 'Academic Management',
    path: '/admin/academic-management',
    icon: 'menu_book'
  },
  {
    title: 'Service Requests',
    path: '/admin/service-requests',
    icon: 'assignment'
  },
  {
    title: 'Maintenance',
    path: '/admin/maintenance',
    icon: 'build'
  },
  {
    title: 'Resource Management',
    path: '/admin/resources',
    icon: 'domain'
  }
]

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

function readStoredUser() {
  const raw =
    localStorage.getItem('user') ||
    sessionStorage.getItem('user')

  if (!raw) return null

  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function AdminLayout({
  title = 'Admin Dashboard',
  user: externalUser,
  onLogout: externalOnLogout,
  theme: externalTheme,
  onThemeToggle: externalOnThemeToggle,
  unreadCount: externalUnreadCount,
  children
}) {
  const navigate = useNavigate()
  const location = useLocation()

  const [storedUser] = useState(readStoredUser)
  const effectiveUser = externalUser || storedUser

  const [localTheme, setLocalTheme] = useState(
    () => localStorage.getItem('unicamflow-theme') || 'light'
  )
  const theme = externalTheme ?? localTheme

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [profile, setProfile] = useState(effectiveUser || {})
  const [localUnreadCount, setLocalUnreadCount] = useState(0)

  const unreadCount =
    typeof externalUnreadCount === 'number'
      ? externalUnreadCount
      : localUnreadCount

  const token =
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  // Apply theme when managing locally
  useEffect(() => {
    if (externalTheme !== undefined) return
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('unicamflow-theme', theme)
  }, [theme, externalTheme])

  const handleThemeToggle = () => {
    if (externalOnThemeToggle) {
      externalOnThemeToggle()
      return
    }
    setLocalTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
  }

  const handleLogout = () => {
    if (externalOnLogout) {
      externalOnLogout()
      return
    }
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')
    navigate('/login')
  }

  // Fetch profile for latest avatar and name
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

        if (!response.ok) return
        const data = await response.json()

        if (!cancelled && data.profile) {
          setProfile((prev) => ({
            ...prev,
            ...data.profile
          }))
          setAvatarFailed(false)
        }
      } catch (err) {
        console.error('Admin layout profile error:', err)
      }
    }

    fetchProfile()

    return () => {
      cancelled = true
    }
  }, [token])

  // Fetch unread notification count when not supplied by parent
  useEffect(() => {
    if (typeof externalUnreadCount === 'number' || !token) return

    let cancelled = false

    const fetchUnread = async () => {
      try {
        const response = await fetch(`${API}/notifications/unread-count`, {
          headers: {
            Authorization: `Bearer ${token}`
          }
        })

        if (!response.ok) return
        const data = await response.json()

        if (!cancelled) {
          setLocalUnreadCount(Number(data.unread_count) || 0)
        }
      } catch (err) {
        console.error('Unread count error:', err)
      }
    }

    fetchUnread()

    return () => {
      cancelled = true
    }
  }, [externalUnreadCount, token])

  // Close mobile sidebar on Escape key
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  const displayName =
    profile?.name || effectiveUser?.name || 'Administrator'

  const profileImage =
    profile?.profile_image && !avatarFailed
      ? `${API_BASE_URL}/uploads/profile/${profile.profile_image}`
      : null

  const initials = getInitials(displayName)

  const isNavItemActive = (itemPath) => {
    if (itemPath === '/dashboard') {
      return location.pathname === '/dashboard'
    }
    return (
      location.pathname === itemPath ||
      location.pathname.startsWith(`${itemPath}/`)
    )
  }

  return (
    <div className="sr-layout">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="sr-backdrop"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Shared Admin Sidebar Navigation */}
      <aside
        aria-label="Admin portal navigation"
        className={`sr-sidebar${sidebarOpen ? ' sr-sidebar--open' : ''}`}
      >
        <div className="sr-sidebar-inner">
          <div className="sr-sidebar-header">
            <Link
              to="/dashboard"
              className="sr-brand"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sr-brand-mark" aria-hidden="true">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M12 3L3 7.5L12 12L21 7.5L12 3Z"
                    fill="#FFFFFF"
                  />
                  <path
                    d="M6 10.5V16.5C6 18.433 8.68629 20 12 20C15.3137 20 18 18.433 18 16.5V10.5L12 13.5L6 10.5Z"
                    fill="#EEE8FF"
                  />
                </svg>
              </span>

              <span className="sr-brand-name">UniCamFlow</span>
            </Link>

            <button
              type="button"
              aria-label="Close navigation menu"
              className="sr-sidebar-close"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          <nav className="sr-nav">
            {ADMIN_NAV_ITEMS.map((item) => {
              const active = isNavItemActive(item.path)
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={`sr-nav-link${
                    active ? ' sr-nav-link--active' : ''
                  }`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <span
                    className="material-symbols-outlined"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span>{item.title}</span>
                </Link>
              )
            })}
          </nav>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="sr-workspace">
        {/* Shared Admin Top Navigation Bar */}
        <header className="sr-topbar">
          <div className="sr-topbar-inner">
            <div className="sr-topbar-left">
              <button
                type="button"
                aria-label="Open navigation menu"
                className="sr-mobile-menu-btn"
                onClick={() => setSidebarOpen(true)}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  menu
                </span>
              </button>

              <div className="sr-topbar-title">
                <span className="sr-topbar-section">{title}</span>
              </div>
            </div>

            <div className="sr-topbar-right">
              {/* Theme Toggle */}
              <button
                type="button"
                aria-label={
                  theme === 'light'
                    ? 'Switch to dark mode'
                    : 'Switch to light mode'
                }
                title={
                  theme === 'light'
                    ? 'Switch to dark mode'
                    : 'Switch to light mode'
                }
                className="sr-icon-btn"
                onClick={handleThemeToggle}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  {theme === 'light' ? 'dark_mode' : 'light_mode'}
                </span>
              </button>

              {/* Notifications */}
              <button
                type="button"
                aria-label={
                  unreadCount > 0
                    ? `View notifications (${unreadCount} unread)`
                    : 'View notifications'
                }
                title="Notifications"
                className="sr-icon-btn"
                onClick={() => navigate('/notifications')}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  notifications
                </span>
                {unreadCount > 0 && (
                  <span className="sr-unread-badge" aria-hidden="true">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Profile Pill */}
              <button
                type="button"
                className="ad-profile-pill"
                onClick={() => navigate('/profile-settings')}
                aria-label="My Profile"
                title="My Profile"
              >
                <span className="sr-avatar" aria-hidden="true">
                  {profileImage ? (
                    <img
                      src={profileImage}
                      alt={displayName}
                      className="sr-avatar-img"
                      onError={() => setAvatarFailed(true)}
                    />
                  ) : (
                    initials
                  )}
                </span>
                <span className="ad-profile-pill-name">{displayName}</span>
              </button>

              {/* Logout */}
              <button
                type="button"
                className="ad-logout-pill"
                onClick={handleLogout}
                aria-label="Logout"
                title="Logout"
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  logout
                </span>
                <span className="ad-logout-label">Logout</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="sr-main">{children}</main>
      </div>
    </div>
  )
}

export default AdminLayout
