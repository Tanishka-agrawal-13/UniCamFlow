
const db = require('../config/db')

const createNotification = async ({
  user_id,
  title,
  message,
  notification_type,
  reference_id = null
}) => {
  const [result] = await db.query(
    `INSERT INTO notifications
     (user_id, title, message, notification_type, reference_id)
     VALUES (?, ?, ?, ?, ?)`,
    [
      user_id,
      title,
      message,
      notification_type,
      reference_id
    ]
  )

  return result.insertId
}

module.exports = createNotification
