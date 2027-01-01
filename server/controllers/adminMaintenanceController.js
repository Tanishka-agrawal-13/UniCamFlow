const db = require('../config/db')
const createNotification = require('../utils/notificationHelper')

const allowedStatuses = [
  'reported',
  'assigned',
  'in_progress',
  'resolved',
  'rejected'
]

const getAdminMaintenanceTickets = async (req, res) => {
  try {
    const institutionId = req.user.institution_id
    const status = req.query.status

    let query = `
      SELECT
        mt.ticket_id, mt.issue_category, mt.description,
        mt.priority, mt.status, mt.resolution_notes,
        mt.location_description, mt.created_at, mt.updated_at,
        mt.resolved_at, mt.reported_by, mt.resource_id,
        NULL AS assigned_to,
        reporter.name AS student_name,
        reporter.email AS student_email,
        r.resource_name, r.resource_type,
        NULL AS assigned_name
      FROM maintenance_tickets mt
      JOIN users reporter ON mt.reported_by = reporter.user_id
      LEFT JOIN resources r ON mt.resource_id = r.resource_id
      WHERE mt.institution_id = ?
    `

    const params = [institutionId]

    if (status && allowedStatuses.includes(status)) {
      query += ' AND mt.status = ?'
      params.push(status)
    }

    query += ' ORDER BY mt.created_at DESC'

    const [tickets] = await db.query(query, params)

    const [updates] = await db.query(
      `SELECT
        mu.update_id, mu.ticket_id, mu.status, mu.remarks,
        mu.created_at, u.name AS updated_by, u.role AS updated_by_role
       FROM maintenance_updates mu
       JOIN users u ON mu.updated_by = u.user_id
       JOIN maintenance_tickets mt ON mu.ticket_id = mt.ticket_id
       WHERE mt.institution_id = ?
       ORDER BY mu.created_at DESC`,
      [institutionId]
    )

    const history = new Map()

    updates.forEach((update) => {
      const items = history.get(update.ticket_id) || []
      items.push(update)
      history.set(update.ticket_id, items)
    })

    tickets.forEach((ticket) => {
      ticket.updates = history.get(ticket.ticket_id) || []
    })

    res.json({ tickets })
  } catch (error) {
    console.error('Admin maintenance list error:', error)
    res.status(500).json({
      message: 'Failed to fetch maintenance tickets'
    })
  }
}


const getMaintenanceStaff = async (req, res) => {
  try {
    const [staff] = await db.query(
      `SELECT u.user_id, u.name, u.email, u.role
       FROM users u
       WHERE u.institution_id = ?
       AND u.role = 'staff'
       AND u.is_active = 1
       AND NOT EXISTS (
         SELECT 1
         FROM faculty_programs fp
         WHERE fp.faculty_id = u.user_id
       )
       ORDER BY u.name`,
      [req.user.institution_id]
    )

    res.json({ staff })
  } catch (error) {
    console.error('Get maintenance staff error:', error)
    res.status(500).json({
      message: 'Failed to fetch available staff'
    })
  }
}


const updateAdminMaintenanceTicket = async (req, res) => {
  const connection = await db.getConnection()
  let transactionStarted = false

  try {
    const institutionId = req.user.institution_id
    const adminId = req.user.user_id
    const ticketId = Number(req.params.ticket_id)

    const { status, assigned_to, resolution_notes } = req.body

    if (Object.prototype.hasOwnProperty.call(req.body, 'priority')) {
      return res.status(400).json({
        message: 'Priority cannot be changed'
      })
    }

    if (!Number.isInteger(ticketId) || ticketId <= 0) {
      return res.status(400).json({
        message: 'Invalid maintenance ticket ID'
      })
    }

    if (status !== undefined && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid maintenance status'
      })
    }

    const cleanNotes =
      typeof resolution_notes === 'string' ? resolution_notes.trim() : ''

    const hasAssignment =
      Object.prototype.hasOwnProperty.call(req.body, 'assigned_to')

    if (status === undefined && !hasAssignment && !cleanNotes) {
      return res.status(400).json({
        message: 'Provide a status, assignment or resolution note'
      })
    }

    await connection.beginTransaction()
    transactionStarted = true

    const [tickets] = await connection.query(
      `SELECT ticket_id, reported_by, status
       FROM maintenance_tickets
       WHERE ticket_id = ? AND institution_id = ?
       FOR UPDATE`,
      [ticketId, institutionId]
    )

    if (!tickets.length) {
      await connection.rollback()
      transactionStarted = false
      return res.status(404).json({
        message: 'Maintenance ticket not found'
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

    let assignedStaffName = null

    if (hasAssignment) {
      const nextAssignedTo = assigned_to ? Number(assigned_to) : null

      if (
        nextAssignedTo !== null &&
        (!Number.isInteger(nextAssignedTo) || nextAssignedTo <= 0)
      ) {
        await connection.rollback()
        transactionStarted = false
        return res.status(400).json({
          message: 'Invalid staff member'
        })
      }

      if (nextAssignedTo !== null) {
        const [staff] = await connection.query(
          `SELECT u.user_id, u.name
           FROM users u
           WHERE u.user_id = ?
           AND u.institution_id = ?
           AND u.role = 'staff'
           AND u.is_active = 1
           AND NOT EXISTS (
           SELECT 1
           FROM faculty_programs fp
           WHERE fp.faculty_id = u.user_id
          )`,
         [nextAssignedTo, institutionId]
        )

        if (!staff.length) {
          await connection.rollback()
          transactionStarted = false
          return res.status(400).json({
            message: 'Selected staff member is invalid or inactive'
          })
        }

        assignedStaffName = staff[0].name
      }
    }

    const nextStatus = status || current.status
    const statusChanged = nextStatus !== current.status
    const effectiveNotes = [
      assignedStaffName ? `Assigned to ${assignedStaffName}` : '',
      cleanNotes
    ]
      .filter(Boolean)
      .join(' — ')
    const hasNewRemark = Boolean(effectiveNotes)

    await connection.query(
      `UPDATE maintenance_tickets
       SET status = ?,
           resolution_notes = CASE
             WHEN ? <> '' THEN ?
             ELSE resolution_notes
           END,
           updated_at = NOW(),
           resolved_at = CASE
             WHEN ? = 'resolved' THEN COALESCE(resolved_at, NOW())
             ELSE NULL
           END
       WHERE ticket_id = ? AND institution_id = ?`,
      [
        nextStatus,
        cleanNotes,
        cleanNotes,
        nextStatus,
        ticketId,
        institutionId
      ]
    )

    if (statusChanged || hasNewRemark) {
      await connection.query(
        `INSERT INTO maintenance_updates
         (ticket_id, updated_by, status, remarks)
         VALUES (?, ?, ?, ?)`,
        [ticketId, adminId, nextStatus, effectiveNotes || null]
      )
    }

    await connection.commit()
    transactionStarted = false

    if (statusChanged || hasNewRemark) {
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
        console.error(
          'Maintenance update notification error:',
          notificationError
        )
      }
    }

    res.json({
      message: 'Maintenance ticket updated successfully'
    })
  } catch (error) {
    if (transactionStarted) await connection.rollback()

    console.error('Update maintenance ticket error:', error)
    res.status(500).json({
      message: 'Failed to update maintenance ticket'
    })
  } finally {
    connection.release()
  }
}

module.exports = {
  getAdminMaintenanceTickets,
  getMaintenanceStaff,
  updateAdminMaintenanceTicket
}