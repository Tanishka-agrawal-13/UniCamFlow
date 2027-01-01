
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import '../App.css'

function Notifications() {
  const navigate = useNavigate()

  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const getToken = () =>
    localStorage.getItem('token') ||
    sessionStorage.getItem('token')

  const fetchNotifications = async () => {
    try {
      setLoading(true)
      setError('')

      const response = await fetch(
        'https://unicamflow.onrender.com/api/notifications',
        {
          headers: {
            Authorization: `Bearer ${getToken()}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to load notifications')
      }

      setNotifications(data.notifications || [])
    } catch (error) {
      console.error(error)
      setError(error.message || 'Unable to load notifications')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!getToken()) {
      navigate('/login')
      return
    }

    fetchNotifications()
  }, [navigate])

  const markAsRead = async (notificationId) => {
    try {
      const response = await fetch(
        `https://unicamflow.onrender.com/api/notifications/${notificationId}/read`,
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${getToken()}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to update notification')
      }

      setNotifications((current) =>
        current.map((notification) =>
          notification.notification_id === notificationId
            ? { ...notification, is_read: 1 }
            : notification
        )
      )
    } catch (error) {
      console.error(error)
      alert(error.message)
    }
  }

  const markAllAsRead = async () => {
    try {
      const response = await fetch(
        'https://unicamflow.onrender.com/api/notifications/read-all',
        {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${getToken()}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to update notifications')
      }

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: 1
        }))
      )
    } catch (error) {
      console.error(error)
      alert(error.message)
    }
  }

  const deleteNotification = async (notificationId) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this notification?'
    )

    if (!confirmed) return

    try {
      const response = await fetch(
        `https://unicamflow.onrender.com/api/notifications/${notificationId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${getToken()}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || 'Failed to delete notification')
      }

      setNotifications((current) =>
        current.filter(
          (notification) =>
            notification.notification_id !== notificationId
        )
      )
    } catch (error) {
      console.error(error)
      alert(error.message)
    }
  }

  const openNotification = async (notification) => {
    if (!notification.is_read) {
      await markAsRead(notification.notification_id)
    }

    if (notification.notification_type === 'service_request') {
      navigate('/service-requests')
    } else if (notification.notification_type === 'booking') {
      navigate('/resource-booking')
    } else if (notification.notification_type === 'maintenance') {
      navigate('/maintenance')
    }
  }

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read
  ).length

  const formatDate = (date) =>
    new Date(date).toLocaleString()

  return (
    <div className="dashboard-page">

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
            className="back-dashboard-btn"
            onClick={() => navigate('/dashboard')}
          >
            Back to Dashboard
          </button>
        </div>
      </nav>

      <main className="dashboard-content">

        <section className="welcome-section">
          <div>
            <p className="dashboard-eyebrow">
              CAMPUS UPDATES
            </p>

            <h1>Notifications</h1>

            <p>
              Stay updated about your campus activities and requests.
            </p>
          </div>
        </section>

        <section className="notifications-section">

          <div className="notifications-header">
            <div>
              <h2>All Notifications</h2>
              <p>
                {unreadCount} unread notification(s)
              </p>
            </div>

            <button
              className="primary-btn"
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
            >
              Mark all as read
            </button>
          </div>

          {loading ? (
            <p>Loading notifications...</p>
          ) : error ? (
            <div>
              <p>{error}</p>
              <button
                className="primary-btn"
                onClick={fetchNotifications}
              >
                Try Again
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="empty-requests">
              <h3>No notifications yet</h3>
              <p>
                Your campus updates will appear here.
              </p>
            </div>
          ) : (
            <div className="notifications-list">

              {notifications.map((notification) => (
                <div
                  className={`notification-item ${
                    notification.is_read ? 'read' : 'unread'
                  }`}
                  key={notification.notification_id}
                >

                  <div
                    className="notification-content"
                    onClick={() => openNotification(notification)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        openNotification(notification)
                      }
                    }}
                  >
                    <div className="notification-title-row">
                      <h3>{notification.title}</h3>

                      {!notification.is_read && (
                        <span className="notification-unread-dot" />
                      )}
                    </div>

                    <p>{notification.message}</p>

                    <span className="notification-date">
                      {formatDate(notification.created_at)}
                    </span>
                  </div>

                  <div className="notification-actions">

                    {!notification.is_read && (
                      <button
                        onClick={() =>
                          markAsRead(notification.notification_id)
                        }
                      >
                        Mark as read
                      </button>
                    )}

                    <button
                      className="notification-delete-btn"
                      onClick={() =>
                        deleteNotification(notification.notification_id)
                      }
                    >
                      Delete
                    </button>

                  </div>

                </div>
              ))}

            </div>
          )}

        </section>

      </main>

    </div>
  )
}

export default Notifications
