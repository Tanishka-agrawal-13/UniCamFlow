const db = require('../config/db')

// Create a maintenance ticket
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

    if (!issue_category || !description) {
      return res.status(400).json({
        message: 'Issue category and description are required'
      })
    }

    const allowedPriorities = [
      'low',
      'medium',
      'high',
      'urgent'
    ]

    const selectedPriority = priority || 'medium'

    if (!allowedPriorities.includes(selectedPriority)) {
      return res.status(400).json({
        message: 'Invalid priority'
      })
    }

    // Resource is optional
    if (resource_id) {
      const [resources] = await db.query(
        `SELECT resource_id
         FROM resources
         WHERE resource_id = ?
         AND institution_id = ?`,
        [resource_id, institution_id]
      )

      if (resources.length === 0) {
        return res.status(400).json({
          message: 'Invalid campus resource'
        })
      }
    }

    const cleanLocation =
      location_description?.trim() || null

    const [result] = await db.query(
      `INSERT INTO maintenance_tickets
       (
         institution_id,
         resource_id,
         location_description,
         reported_by,
         issue_category,
         description,
         priority
       )
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        institution_id,
        resource_id || null,
        cleanLocation,
        reported_by,
        issue_category.trim(),
        description.trim(),
        selectedPriority
      ]
    )

    res.status(201).json({
      message: 'Maintenance ticket created successfully',
      ticket_id: result.insertId
    })

  } catch (error) {
    console.error(
      'Create maintenance ticket error:',
      error
    )

    res.status(500).json({
      message: 'Failed to create maintenance ticket'
    })
  }
}


// Get campus resources for issue reporting
const getMaintenanceResources = async (req, res) => {
  try {
    const institution_id = req.user.institution_id

    const [resources] = await db.query(
      `SELECT
        r.resource_id,
        r.resource_name,
        r.resource_type,
        r.block_id,
        r.floor_number,
        r.room_number,
        r.location
       FROM resources r
       WHERE r.institution_id = ?
       ORDER BY r.resource_name ASC`,
      [institution_id]
    )

    res.json({
      resources
    })

  } catch (error) {
    console.error(
      'Get maintenance resources error:',
      error
    )

    res.status(500).json({
      message: 'Failed to fetch campus resources'
    })
  }
}


// Get logged-in user's maintenance tickets
const getMyMaintenanceTickets = async (req, res) => {
  try {
    const reported_by = req.user.user_id

    const [tickets] = await db.query(
      `SELECT
        mt.ticket_id,
        mt.issue_category,
        mt.description,
        mt.priority,
        mt.status,
        mt.created_at,
        mt.updated_at,
        mt.resolved_at,
        mt.location_description,

        r.resource_name AS resource_name,
        r.resource_type,
        r.room_number,
        r.location

       FROM maintenance_tickets mt

       LEFT JOIN resources r
         ON mt.resource_id = r.resource_id

       WHERE mt.reported_by = ?

       ORDER BY mt.created_at DESC`,
      [reported_by]
    )

    res.json({
      tickets
    })

  } catch (error) {
    console.error(
      'Get maintenance tickets error:',
      error
    )

    res.status(500).json({
      message: 'Failed to fetch maintenance tickets'
    })
  }
}


// Get one maintenance ticket
const getMaintenanceTicketById = async (req, res) => {
  try {
    const ticket_id = req.params.ticketId
    const reported_by = req.user.user_id

    const [tickets] = await db.query(
      `SELECT
        mt.ticket_id,
        mt.issue_category,
        mt.description,
        mt.priority,
        mt.status,
        mt.resolution_notes,
        mt.created_at,
        mt.updated_at,
        mt.resolved_at,
        mt.location_description,

        r.resource_name AS resource_name,
        r.resource_type,
        r.room_number,
        r.location

       FROM maintenance_tickets mt

       LEFT JOIN resources r
         ON mt.resource_id = r.resource_id

       WHERE mt.ticket_id = ?
       AND mt.reported_by = ?`,
      [ticket_id, reported_by]
    )

    if (tickets.length === 0) {
      return res.status(404).json({
        message: 'Maintenance ticket not found'
      })
    }

    res.json({
      ticket: tickets[0]
    })

  } catch (error) {
    console.error(
      'Get maintenance ticket error:',
      error
    )

    res.status(500).json({
      message: 'Failed to fetch maintenance ticket'
    })
  }
}


module.exports = {
  createMaintenanceTicket,
  getMaintenanceResources,
  getMyMaintenanceTickets,
  getMaintenanceTicketById
}