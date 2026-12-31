
const db = require('../config/db')
const createNotification = require('../utils/notificationHelper')

const allowedStatuses = [
  'submitted',
  'assigned',
  'in_progress',
  'resolved',
  'rejected'
]

const getAdminServiceRequests = async (req, res) => {
  try {
    const institution_id = req.user.institution_id
    const status = req.query.status

    let query = `
      SELECT
        sr.request_id,
        sr.student_id,
        sr.subject,
        sr.description,
        sr.status,
        sr.priority,
        sr.created_at,
        sr.updated_at,
        sr.resolved_at,
        u.name AS student_name,
        u.email AS student_email,
        u.student_id AS enrollment_id,
        d.department_name,
        sc.category_name
      FROM service_requests sr
      JOIN departments d
        ON sr.department_id = d.department_id
      JOIN users u
        ON sr.student_id = u.user_id
      JOIN service_categories sc
        ON sr.category_id = sc.category_id
      WHERE d.institution_id = ?
    `

    const params = [institution_id]

    if (status && allowedStatuses.includes(status)) {
      query += ' AND sr.status = ?'
      params.push(status)
    }

    query += ' ORDER BY sr.created_at DESC'

    const [requests] = await db.query(query, params)

    res.json({ requests })
  } catch (error) {
    console.error('Admin service requests error:', error)

    res.status(500).json({
      message: 'Failed to fetch service requests'
    })
  }
}

const getAdminServiceRequestById = async (req, res) => {
  try {
    const institution_id = req.user.institution_id
    const request_id = Number(req.params.request_id)

    const [requests] = await db.query(
      `SELECT
        sr.*,
        u.name AS student_name,
        u.email AS student_email,
        u.student_id AS enrollment_id,
        d.department_name,
        sc.category_name
       FROM service_requests sr
       JOIN departments d
         ON sr.department_id = d.department_id
       JOIN users u
         ON sr.student_id = u.user_id
       JOIN service_categories sc
         ON sr.category_id = sc.category_id
       WHERE sr.request_id = ?
       AND d.institution_id = ?`,
      [request_id, institution_id]
    )

    if (requests.length === 0) {
      return res.status(404).json({
        message: 'Service request not found'
      })
    }

    const [updates] = await db.query(
      `SELECT
        ru.update_id,
        ru.status,
        ru.remarks,
        ru.created_at,
        u.name AS updated_by
       FROM request_updates ru
       JOIN users u
         ON ru.staff_id = u.user_id
       WHERE ru.request_id = ?
       ORDER BY ru.created_at DESC`,
      [request_id]
    )

    res.json({
      request: requests[0],
      updates
    })
  } catch (error) {
    console.error('Get service request details error:', error)

    res.status(500).json({
      message: 'Failed to fetch service request details'
    })
  }
}

const updateAdminServiceRequest = async (req, res) => {
  const connection = await db.getConnection()
  let transactionStarted = false

  try {
    const institution_id = req.user.institution_id
    const admin_id = req.user.user_id
    const request_id = Number(req.params.request_id)

    const { status, remarks } = req.body

    // Priority is read-only.
    if (Object.prototype.hasOwnProperty.call(req.body, 'priority')) {
      return res.status(400).json({
        message: 'Priority cannot be changed'
      })
    }

    if (!Number.isInteger(request_id) || request_id <= 0) {
      return res.status(400).json({
        message: 'Invalid service request ID'
      })
    }

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid request status'
      })
    }

    const cleanRemarks = String(remarks || '').trim() || null

    if (!status && !cleanRemarks) {
      return res.status(400).json({
        message: 'Provide a status or remark to update'
      })
    }

    await connection.beginTransaction()
    transactionStarted = true

    const [requests] = await connection.query(
      `SELECT
        sr.request_id,
        sr.student_id,
        sr.status
       FROM service_requests sr
       JOIN departments d
         ON sr.department_id = d.department_id
       WHERE sr.request_id = ?
       AND d.institution_id = ?
       FOR UPDATE`,
      [request_id, institution_id]
    )

    if (requests.length === 0) {
      await connection.rollback()
      transactionStarted = false

      return res.status(404).json({
        message: 'Service request not found'
      })
    }

    const current = requests[0]

    // Resolved and rejected requests are permanently closed.
    if (['resolved', 'rejected'].includes(current.status)) {
      await connection.rollback()
      transactionStarted = false

      return res.status(409).json({
        message: 'This service request is closed and cannot be updated.'
      })
    }

    const nextStatus = status || current.status

    await connection.query(
      `UPDATE service_requests
       SET status = ?,
           resolved_at = CASE
             WHEN ? = 'resolved' THEN COALESCE(resolved_at, NOW())
             ELSE NULL
           END
       WHERE request_id = ?`,
      [nextStatus, nextStatus, request_id]
    )

    if (status && status !== current.status) {
      await connection.query(
        `INSERT INTO request_updates
         (request_id, staff_id, status, remarks)
         VALUES (?, ?, ?, ?)`,
        [request_id, admin_id, nextStatus, cleanRemarks]
      )
    } else if (cleanRemarks) {
      await connection.query(
        `INSERT INTO request_updates
         (request_id, staff_id, status, remarks)
         VALUES (?, ?, ?, ?)`,
        [request_id, admin_id, nextStatus, cleanRemarks]
      )
    }

    await connection.commit()
    transactionStarted = false

    if (status && status !== current.status) {
      try {
        await createNotification({
          user_id: current.student_id,
          title: 'Service Request Updated',
          message: `Your service request #${request_id} status is now ${nextStatus.replace('_', ' ')}.`,
          notification_type: 'service_request',
          reference_id: request_id
        })
      } catch (notificationError) {
        console.error(
          'Service request update notification error:',
          notificationError
        )
      }
    }

    res.json({
      message: 'Service request updated successfully'
    })
  } catch (error) {
    if (transactionStarted) {
      await connection.rollback()
    }

    console.error('Update admin service request error:', error)

    res.status(500).json({
      message: 'Failed to update service request'
    })
  } finally {
    connection.release()
  }
}

module.exports = {
  getAdminServiceRequests,
  getAdminServiceRequestById,
  updateAdminServiceRequest
}
