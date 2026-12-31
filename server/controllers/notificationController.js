
const db = require('../config/db')

// Get all notifications of logged-in user
const getMyNotifications = async (req, res) => {
  try {
    const [notifications] = await db.query(
      `SELECT notification_id, title, message, notification_type,
              reference_id, is_read, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [req.user.user_id]
    )

    res.json({ notifications })
  } catch (error) {
    console.error('Get notifications error:', error)
    res.status(500).json({ message: 'Failed to fetch notifications' })
  }
}

// Get unread notification count
const getUnreadCount = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT COUNT(*) AS unread_count
       FROM notifications
       WHERE user_id = ? AND is_read = 0`,
      [req.user.user_id]
    )

    res.json({ unread_count: rows[0].unread_count })
  } catch (error) {
    console.error('Unread count error:', error)
    res.status(500).json({ message: 'Failed to fetch unread count' })
  }
}

// Mark one notification as read
const markNotificationAsRead = async (req, res) => {
  try {
    const { notification_id } = req.params

    const [existing] = await db.query(
      `SELECT notification_id
       FROM notifications
       WHERE notification_id = ? AND user_id = ?`,
      [notification_id, req.user.user_id]
    )

    if (existing.length === 0) {
      return res.status(404).json({ message: 'Notification not found' })
    }

    await db.query(
      `UPDATE notifications
       SET is_read = 1
       WHERE notification_id = ? AND user_id = ?`,
      [notification_id, req.user.user_id]
    )

    res.json({ message: 'Notification marked as read' })
  } catch (error) {
    console.error('Mark notification read error:', error)
    res.status(500).json({ message: 'Failed to update notification' })
  }
}

// Mark all notifications as read
const markAllNotificationsAsRead = async (req, res) => {
  try {
    await db.query(
      `UPDATE notifications
       SET is_read = 1
       WHERE user_id = ? AND is_read = 0`,
      [req.user.user_id]
    )

    res.json({ message: 'All notifications marked as read' })
  } catch (error) {
    console.error('Mark all read error:', error)
    res.status(500).json({ message: 'Failed to update notifications' })
  }
}

// Delete one notification
const deleteNotification = async (req, res) => {
  try {
    const { notification_id } = req.params

    const [result] = await db.query(
      `DELETE FROM notifications
       WHERE notification_id = ? AND user_id = ?`,
      [notification_id, req.user.user_id]
    )

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Notification not found' })
    }

    res.json({ message: 'Notification deleted successfully' })
  } catch (error) {
    console.error('Delete notification error:', error)
    res.status(500).json({ message: 'Failed to delete notification' })
  }
}

module.exports = {
  getMyNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification
}
