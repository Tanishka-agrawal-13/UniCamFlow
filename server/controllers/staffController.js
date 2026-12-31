const db = require('../config/db')
const createNotification = require('../utils/notificationHelper')

const getStaffOverview = async (req, res) => {
  try {
    const userId = req.user.user_id
    const institutionId = req.user.institution_id
    const departmentId = req.user.department_id

    if (!departmentId) {
      return res.status(400).json({
        message: 'Your account is not assigned to a department.'
      })
    }

    const [departmentRows] = await db.query(
      `SELECT department_name
       FROM departments
       WHERE department_id = ? AND institution_id = ?`,
      [departmentId, institutionId]
    )

    if (!departmentRows.length) {
      return res.status(404).json({ message: 'Department not found' })
    }

    const [serviceRequests] = await db.query(
      `SELECT
        sr.request_id, sr.subject, sr.description, sr.status,
        sr.priority, sr.created_at, sr.updated_at,
        requester.name AS requester_name,
        requester.email AS requester_email,
        requester.role AS requester_role,
        sc.category_name, d.department_name
       FROM service_requests sr
       JOIN departments d ON sr.department_id = d.department_id
       JOIN users requester ON sr.student_id = requester.user_id
       JOIN service_categories sc ON sr.category_id = sc.category_id
       WHERE sr.department_id = ? AND d.institution_id = ?
       ORDER BY sr.created_at DESC`,
      [departmentId, institutionId]
    )

    const [requestUpdates] = await db.query(
      `SELECT
        ru.update_id, ru.request_id, ru.status, ru.remarks,
        ru.created_at, u.name AS updated_by
       FROM request_updates ru
       JOIN users u ON ru.staff_id = u.user_id
       JOIN service_requests sr ON ru.request_id = sr.request_id
       JOIN departments d ON sr.department_id = d.department_id
       WHERE sr.department_id = ? AND d.institution_id = ?
       ORDER BY ru.created_at DESC`,
      [departmentId, institutionId]
    )

    const requestHistory = new Map()
    requestUpdates.forEach((update) => {
      const history = requestHistory.get(update.request_id) || []
      history.push(update)
      requestHistory.set(update.request_id, history)
    })

    serviceRequests.forEach((request) => {
      request.updates = requestHistory.get(request.request_id) || []
    })

    const [maintenanceTickets] = await db.query(
      `SELECT
        mt.ticket_id, mt.issue_category, mt.description,
        mt.priority, mt.status, mt.location_description,
        mt.resolution_notes, mt.created_at, mt.updated_at,
        reporter.name AS requester_name,
        reporter.email AS requester_email,
        reporter.role AS requester_role,
        r.resource_name, r.room_number
       FROM maintenance_tickets mt
       JOIN users reporter ON mt.reported_by = reporter.user_id
       LEFT JOIN resources r ON mt.resource_id = r.resource_id
       WHERE mt.assigned_to = ? AND mt.institution_id = ?
       ORDER BY mt.created_at DESC`,
      [userId, institutionId]
    )

    const [maintenanceUpdates] = await db.query(
      `SELECT
        mu.update_id, mu.ticket_id, mu.status, mu.remarks,
        mu.created_at, u.name AS updated_by
       FROM maintenance_updates mu
       JOIN users u ON mu.updated_by = u.user_id
       JOIN maintenance_tickets mt ON mu.ticket_id = mt.ticket_id
       WHERE mt.assigned_to = ? AND mt.institution_id = ?
       ORDER BY mu.created_at DESC`,
      [userId, institutionId]
    )

    const maintenanceHistory = new Map()
    maintenanceUpdates.forEach((update) => {
      const history = maintenanceHistory.get(update.ticket_id) || []
      history.push(update)
      maintenanceHistory.set(update.ticket_id, history)
    })

    maintenanceTickets.forEach((ticket) => {
      ticket.updates = maintenanceHistory.get(ticket.ticket_id) || []
    })

    res.json({
      department_name: departmentRows[0].department_name,
      service_requests: serviceRequests,
      maintenance_tickets: maintenanceTickets,
      stats: {
        total_requests: serviceRequests.length,
        open_requests: serviceRequests.filter(
          (item) => !['resolved', 'rejected'].includes(item.status)
        ).length,
        assigned_maintenance: maintenanceTickets.filter(
          (item) => !['resolved', 'rejected'].includes(item.status)
        ).length
      }
    })
  } catch (error) {
    console.error('Staff overview error:', error)
    res.status(500).json({ message: 'Failed to load staff dashboard' })
  }
}

const updateDepartmentServiceRequest = async (req, res) => {
  const connection = await db.getConnection()
  let transactionStarted = false

  try {
    const requestId = Number(req.params.request_id)
    const staffId = req.user.user_id
    const institutionId = req.user.institution_id
    const departmentId = req.user.department_id
    const { status, remarks } = req.body

    const allowedStatuses = ['assigned', 'in_progress', 'resolved']

    if (!Number.isInteger(requestId) || requestId <= 0) {
      return res.status(400).json({ message: 'Invalid request ID' })
    }

    if (!departmentId) {
      return res.status(403).json({
        message: 'No department assigned to your account'
      })
    }

    if (status !== undefined && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid service request status'
      })
    }

    const cleanRemarks = typeof remarks === 'string' ? remarks.trim() : ''

    if (status === undefined && !cleanRemarks) {
      return res.status(400).json({
        message: 'Provide a status or a remark'
      })
    }

    await connection.beginTransaction()
    transactionStarted = true

    const [requests] = await connection.query(
      `SELECT sr.request_id, sr.student_id, sr.status
       FROM service_requests sr
       JOIN departments d ON sr.department_id = d.department_id
       WHERE sr.request_id = ?
       AND sr.department_id = ?
       AND d.institution_id = ?
       FOR UPDATE`,
      [requestId, departmentId, institutionId]
    )

    if (!requests.length) {
      await connection.rollback()
      transactionStarted = false
      return res.status(404).json({
        message: 'Service request not found in your department'
      })
    }

    const current = requests[0]

    if (['resolved', 'rejected'].includes(current.status)) {
      await connection.rollback()
      transactionStarted = false
      return res.status(409).json({
        message: 'This service request is closed and cannot be updated.'
      })
    }

    const nextStatus = status || current.status
    const statusChanged = nextStatus !== current.status

    if (statusChanged) {
      await connection.query(
        `UPDATE service_requests
         SET status = ?,
             updated_at = NOW(),
             resolved_at = CASE
               WHEN ? = 'resolved' THEN NOW()
               ELSE NULL
             END
         WHERE request_id = ?`,
        [nextStatus, nextStatus, requestId]
      )
    }

    if (statusChanged || cleanRemarks) {
      await connection.query(
        `INSERT INTO request_updates
         (request_id, staff_id, status, remarks)
         VALUES (?, ?, ?, ?)`,
        [requestId, staffId, nextStatus, cleanRemarks || null]
      )
    }

    await connection.commit()
    transactionStarted = false

    if (statusChanged || cleanRemarks) {
      try {
        await createNotification({
          user_id: current.student_id,
          title: 'Service Request Updated',
          message: statusChanged
            ? `Your service request #${requestId} status is now ${nextStatus.replace('_', ' ')}.`
            : `A new remark was added to your service request #${requestId}.`,
          notification_type: 'service_request',
          reference_id: requestId
        })
      } catch (notificationError) {
        console.error('Staff service notification error:', notificationError)
      }
    }

    res.json({ message: 'Service request updated successfully' })
  } catch (error) {
    if (transactionStarted) await connection.rollback()
    console.error('Staff service request update error:', error)
    res.status(500).json({ message: 'Failed to update service request' })
  } finally {
    connection.release()
  }
}

const updateAssignedMaintenanceTicket = async (req, res) => {
  const connection = await db.getConnection()
  let transactionStarted = false

  try {
    const ticketId = Number(req.params.ticket_id)
    const staffId = req.user.user_id
    const institutionId = req.user.institution_id
    const { status, resolution_notes } = req.body

    const allowedStatuses = ['assigned', 'in_progress', 'resolved']

    if (!Number.isInteger(ticketId) || ticketId <= 0) {
      return res.status(400).json({ message: 'Invalid ticket ID' })
    }

    if (status !== undefined && !allowedStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid maintenance status' })
    }

    const cleanNotes =
      typeof resolution_notes === 'string' ? resolution_notes.trim() : ''

    if (status === undefined && !cleanNotes) {
      return res.status(400).json({
        message: 'Provide a status or a remark'
      })
    }

    await connection.beginTransaction()
    transactionStarted = true

    const [tickets] = await connection.query(
      `SELECT ticket_id, reported_by, status
       FROM maintenance_tickets
       WHERE ticket_id = ?
       AND assigned_to = ?
       AND institution_id = ?
       FOR UPDATE`,
      [ticketId, staffId, institutionId]
    )

    if (!tickets.length) {
      await connection.rollback()
      transactionStarted = false
      return res.status(404).json({
        message: 'Assigned maintenance ticket not found'
      })
    }

    const current = tickets[0]

    if (['resolved', 'rejected'].includes(current.status)) {
      await connection.rollback()
      transactionStarted = false
      return res.status(409).json({
        message: 'This maintenance ticket is closed and cannot be updated.'
      })
    }

    const nextStatus = status || current.status
    const statusChanged = nextStatus !== current.status

    if (statusChanged || cleanNotes) {
      await connection.query(
        `UPDATE maintenance_tickets
         SET status = ?,
             resolution_notes = CASE
               WHEN ? IS NOT NULL AND ? <> '' THEN ?
               ELSE resolution_notes
             END,
             updated_at = NOW(),
             resolved_at = CASE
               WHEN ? = 'resolved' THEN NOW()
               ELSE NULL
             END
         WHERE ticket_id = ?
         AND assigned_to = ?
         AND institution_id = ?`,
        [
          nextStatus,
          cleanNotes || null,
          cleanNotes,
          cleanNotes,
          nextStatus,
          ticketId,
          staffId,
          institutionId
        ]
      )

      await connection.query(
        `INSERT INTO maintenance_updates
         (ticket_id, updated_by, status, remarks)
         VALUES (?, ?, ?, ?)`,
        [ticketId, staffId, nextStatus, cleanNotes || null]
      )
    }

    await connection.commit()
    transactionStarted = false

    if (statusChanged || cleanNotes) {
      try {
        await createNotification({
          user_id: current.reported_by,
          title: 'Maintenance Ticket Updated',
          message: statusChanged
            ? `Your maintenance ticket #${ticketId} status is now ${nextStatus.replace('_', ' ')}.`
            : `A new remark was added to your maintenance ticket #${ticketId}.`,
          notification_type: 'maintenance',
          reference_id: ticketId
        })
      } catch (notificationError) {
        console.error('Staff maintenance notification error:', notificationError)
      }
    }

    res.json({ message: 'Maintenance ticket updated successfully' })
  } catch (error) {
    if (transactionStarted) await connection.rollback()
    console.error('Staff maintenance update error:', error)
    res.status(500).json({ message: 'Failed to update maintenance ticket' })
  } finally {
    connection.release()
  }
}

module.exports = {
  getStaffOverview,
  updateDepartmentServiceRequest,
  updateAssignedMaintenanceTicket
}