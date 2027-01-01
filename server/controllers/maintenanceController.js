const db = require('../config/db')
const createNotification = require('../utils/notificationHelper')

const createMaintenanceTicket = async (req, res) => {
  try {
    const {
      resource_id,
      location_description,
      issue_category,
      description,
      priority
    } = req.body

    const reported_by = req.user.user_id
    const institution_id = req.user.institution_id

    if (!issue_category?.trim() || !description?.trim()) {
      return res.status(400).json({
        message: 'Issue category and description are required'
      })
    }

    const allowedPriorities = ['low', 'medium', 'high', 'urgent']
    const selectedPriority = priority || 'medium'

    if (!allowedPriorities.includes(selectedPriority)) {
      return res.status(400).json({ message: 'Invalid priority' })
    }

    if (resource_id) {
      const [resources] = await db.query(
        `SELECT resource_id
         FROM resources
         WHERE resource_id = ? AND institution_id = ?`,
        [resource_id, institution_id]
      )

      if (!resources.length) {
        return res.status(400).json({ message: 'Invalid campus resource' })
      }
    }

    const [result] = await db.query(
      `INSERT INTO maintenance_tickets
       (
         institution_id, resource_id, location_description,
         reported_by, issue_category, description, priority
       )
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        institution_id,
        resource_id || null,
        location_description?.trim() || null,
        reported_by,
        issue_category.trim(),
        description.trim(),
        selectedPriority
      ]
    )

    try {
      await createNotification({
        user_id: reported_by,
        title: 'Maintenance Ticket Submitted',
        message: `Your maintenance ticket for "${issue_category}" has been submitted successfully.`,
        notification_type: 'maintenance',
        reference_id: result.insertId
      })
    } catch (notificationError) {
      console.error('Maintenance notification error:', notificationError)
    }

    res.status(201).json({
      message: 'Maintenance ticket created successfully',
      ticket_id: result.insertId
    })
  } catch (error) {
    console.error('Create maintenance ticket error:', error)
    res.status(500).json({ message: 'Failed to create maintenance ticket' })
  }
}

const getMaintenanceResources = async (req, res) => {
  try {
    const [resources] = await db.query(
      `SELECT
        resource_id, resource_name, resource_type,
        block_id, floor_number, room_number, location
       FROM resources
       WHERE institution_id = ?
       ORDER BY resource_name ASC`,
      [req.user.institution_id]
    )

    res.json({ resources })
  } catch (error) {
    console.error('Get maintenance resources error:', error)
    res.status(500).json({ message: 'Failed to fetch campus resources' })
  }
}

const getMyMaintenanceTickets = async (req, res) => {
  try {
    const reported_by = req.user.user_id

    const [tickets] = await db.query(
      `SELECT
        mt.ticket_id, mt.issue_category, mt.description,
        mt.priority, mt.status, mt.created_at, mt.updated_at,
        mt.resolved_at, mt.location_description,
        r.resource_name, r.resource_type, r.room_number, r.location
       FROM maintenance_tickets mt
       LEFT JOIN resources r ON mt.resource_id = r.resource_id
       WHERE mt.reported_by = ?
       ORDER BY mt.created_at DESC`,
      [reported_by]
    )

    const [updates] = await db.query(
      `SELECT
        mu.update_id, mu.ticket_id, mu.status, mu.remarks,
        mu.created_at, u.name AS updated_by, u.role AS updated_by_role
       FROM maintenance_updates mu
       JOIN users u ON mu.updated_by = u.user_id
       JOIN maintenance_tickets mt ON mu.ticket_id = mt.ticket_id
       WHERE mt.reported_by = ?
       ORDER BY mu.created_at DESC`,
      [reported_by]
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
    console.error('Get maintenance tickets error:', error)
    res.status(500).json({ message: 'Failed to fetch maintenance tickets' })
  }
}

const getMaintenanceTicketById = async (req, res) => {
  try {
    const ticket_id = Number(req.params.ticketId)
    const reported_by = req.user.user_id

    const [tickets] = await db.query(
      `SELECT
        mt.ticket_id, mt.issue_category, mt.description,
        mt.priority, mt.status, mt.resolution_notes,
        mt.created_at, mt.updated_at, mt.resolved_at,
        mt.location_description,
        r.resource_name, r.resource_type, r.room_number, r.location
       FROM maintenance_tickets mt
       LEFT JOIN resources r ON mt.resource_id = r.resource_id
       WHERE mt.ticket_id = ? AND mt.reported_by = ?`,
      [ticket_id, reported_by]
    )

    if (!tickets.length) {
      return res.status(404).json({
        message: 'Maintenance ticket not found'
      })
    }

    const [updates] = await db.query(
      `SELECT
        mu.update_id, mu.status, mu.remarks, mu.created_at,
        u.name AS updated_by, u.role AS updated_by_role
       FROM maintenance_updates mu
       JOIN users u ON mu.updated_by = u.user_id
       WHERE mu.ticket_id = ?
       ORDER BY mu.created_at DESC`,
      [ticket_id]
    )

    res.json({
      ticket: {
        ...tickets[0],
        updates
      }
    })
  } catch (error) {
    console.error('Get maintenance ticket error:', error)
    res.status(500).json({ message: 'Failed to fetch maintenance ticket' })
  }
}

module.exports = {
  createMaintenanceTicket,
  getMaintenanceResources,
  getMyMaintenanceTickets,
  getMaintenanceTicketById
}