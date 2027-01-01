const jwt = require('jsonwebtoken')
const db = require('../config/db')

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Authentication token required'
      })
    }

    const token = authHeader.split(' ')[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)

    if (!decoded.user_id) {
      return res.status(401).json({
        message: 'Invalid authentication token'
      })
    }

    const [users] = await db.query(
      `SELECT
        u.user_id,
        u.institution_id,
        i.institution_name,
        u.name,
        u.email,
        u.role,
        u.department_id,
        u.is_active
       FROM users u
       LEFT JOIN institutions i
         ON u.institution_id = i.institution_id
       WHERE u.user_id = ?
       LIMIT 1`,
      [decoded.user_id]
    )

    if (users.length === 0) {
      return res.status(401).json({
        message: 'User account not found'
      })
    }

    const user = users[0]

    // Check whether the account is active
    if (Number(user.is_active) !== 1) {
      return res.status(403).json({
        message: 'Your account has been deactivated. Contact your administrator.'
      })
    }

    req.user = {
      ...decoded,
      user_id: user.user_id,
      institution_id: user.institution_id,
      institution_name: user.institution_name,
      name: user.name,
      email: user.email,
      role: user.role,
      department_id: user.department_id
    }

    next()
  } catch (error) {
    console.error('Authentication error:', error.message)

    return res.status(401).json({
      message: 'Invalid or expired token'
    })
  }
}

module.exports = authMiddleware
