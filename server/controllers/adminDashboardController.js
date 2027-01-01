const db = require('../config/db')

const getAdminDashboardStats = async (req, res) => {
  try {
    const institution_id = req.user.institution_id

    const [
      [students],
      [staff],
      [serviceRequests],
      [maintenanceTickets],
      [resources]
    ] = await Promise.all([
      db.query(
        `SELECT COUNT(*) AS total
         FROM users
         WHERE institution_id = ?
         AND role = 'student'`,
        [institution_id]
      ),

      db.query(
        `SELECT COUNT(*) AS total
         FROM users
         WHERE institution_id = ?
         AND role = 'staff'`,
        [institution_id]
      ),

      db.query(
        `SELECT COUNT(*) AS total
         FROM service_requests sr
         JOIN departments d
           ON sr.department_id = d.department_id
         WHERE d.institution_id = ?
         AND sr.status IN ('submitted', 'assigned', 'in_progress')`,
        [institution_id]
      ),

      db.query(
        `SELECT COUNT(*) AS total
         FROM maintenance_tickets
         WHERE institution_id = ?
         AND status IN ('reported', 'assigned', 'in_progress')`,
        [institution_id]
      ),

      db.query(
        `SELECT COUNT(*) AS total
         FROM resources
         WHERE institution_id = ?`,
        [institution_id]
      )
    ])

    res.json({
      stats: {
        total_students: Number(students[0].total),
        total_staff: Number(staff[0].total),
        pending_service_requests: Number(serviceRequests[0].total),
        pending_maintenance_tickets: Number(maintenanceTickets[0].total),
        total_resources: Number(resources[0].total)
      }
    })
  } catch (error) {
    console.error('Admin dashboard stats error:', error)

    res.status(500).json({
      message: 'Failed to fetch dashboard statistics'
    })
  }
}

module.exports = { getAdminDashboardStats }