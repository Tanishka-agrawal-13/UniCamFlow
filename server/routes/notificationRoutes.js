
const express = require('express')

const {
  getMyNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification
} = require('../controllers/notificationController')

const authMiddleware = require('../middleware/authMiddleware')

const router = express.Router()

router.get('/', authMiddleware, getMyNotifications)
router.get('/unread-count', authMiddleware, getUnreadCount)
router.put('/read-all', authMiddleware, markAllNotificationsAsRead)
router.put('/:notification_id/read', authMiddleware, markNotificationAsRead)
router.delete('/:notification_id', authMiddleware, deleteNotification)

module.exports = router
