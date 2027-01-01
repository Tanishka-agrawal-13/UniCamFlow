
const db = require('../config/db')

const ALLOWED_STATUSES = [
  'available',
  'unavailable',
  'maintenance'
]

function normalizeFloorNumber(value) {
  if (value === undefined || value === null) return null
  const trimmed = String(value).trim()
  return trimmed === '' ? null : trimmed.slice(0, 30)
}

function normalizeCapacity(value) {
  if (value === undefined || value === null || value === '') {
    return { valid: true, value: null }
  }
  const num = Number(value)
  if (!Number.isInteger(num) || num < 0) {
    return { valid: false, value: null }
  }
  return { valid: true, value: num }
}

// GET ALL RESOURCES
const getAllResources = async (req, res) => {
  try {
    const institution_id = req.user.institution_id

    const [resources] = await db.query(
      `SELECT
        r.resource_id,
        r.resource_name,
        r.resource_type,
        r.block_id,
        b.block_name,
        r.floor_number,
        r.room_number,
        r.location,
        r.capacity,
        r.description,
        r.availability_status,
        r.is_bookable,
        r.created_at,
        COALESCE(bk.active_bookings_count, 0) AS active_bookings_count,
        COALESCE(bk.total_bookings_count, 0) AS total_bookings_count,
        COALESCE(mt.open_maintenance_count, 0) AS open_maintenance_count
       FROM resources r
       LEFT JOIN blocks b
         ON r.block_id = b.block_id
       LEFT JOIN (
         SELECT
           resource_id,
           COUNT(*) AS total_bookings_count,
           SUM(CASE WHEN status IN ('pending', 'approved') THEN 1 ELSE 0 END) AS active_bookings_count
         FROM bookings
         GROUP BY resource_id
       ) bk
         ON r.resource_id = bk.resource_id
       LEFT JOIN (
         SELECT
           resource_id,
           COUNT(*) AS open_maintenance_count
         FROM maintenance_tickets
         WHERE resource_id IS NOT NULL
           AND status IN ('open', 'reported', 'assigned', 'in_progress')
         GROUP BY resource_id
       ) mt
         ON r.resource_id = mt.resource_id
       WHERE r.institution_id = ?
       ORDER BY r.resource_name ASC`,
      [institution_id]
    )

    const formattedResources = resources.map((resource) => ({
      ...resource,
      active_bookings_count: Number(resource.active_bookings_count) || 0,
      total_bookings_count: Number(resource.total_bookings_count) || 0,
      open_maintenance_count: Number(resource.open_maintenance_count) || 0,
      is_currently_booked: Number(resource.active_bookings_count) > 0
    }))

    const stats = {
      total_resources: formattedResources.length,
      available_resources: formattedResources.filter(
        (r) => r.availability_status === 'available'
      ).length,
      booked_resources: formattedResources.filter(
        (r) => r.is_currently_booked
      ).length,
      maintenance_resources: formattedResources.filter(
        (r) => r.availability_status === 'maintenance'
      ).length
    }

    res.json({ resources: formattedResources, stats })
  } catch (error) {
    console.error('Get resources error:', error)
    res.status(500).json({
      message: 'Failed to fetch resources'
    })
  }
}


// GET RESOURCE DETAILS
const getResourceDetails = async (req, res) => {
  try {
    const institution_id = req.user.institution_id
    const resourceId = Number(req.params.resource_id)

    if (!Number.isInteger(resourceId) || resourceId <= 0) {
      return res.status(400).json({
        message: 'Invalid resource ID'
      })
    }

    const [resources] = await db.query(
      `SELECT
        r.resource_id,
        r.resource_name,
        r.resource_type,
        r.block_id,
        b.block_name,
        r.floor_number,
        r.room_number,
        r.location,
        r.capacity,
        r.description,
        r.availability_status,
        r.is_bookable,
        r.created_at
       FROM resources r
       LEFT JOIN blocks b
         ON r.block_id = b.block_id
       WHERE r.resource_id = ?
         AND r.institution_id = ?
       LIMIT 1`,
      [resourceId, institution_id]
    )

    if (resources.length === 0) {
      return res.status(404).json({
        message: 'Resource not found'
      })
    }

    const [[bookings], [maintenanceTickets], [bookingCounts]] = await Promise.all([
      db.query(
        `SELECT
          bk.booking_id,
          bk.booking_date,
          bk.start_time,
          bk.end_time,
          bk.purpose,
          bk.participants,
          bk.status,
          bk.remarks,
          bk.created_at,
          u.name AS booked_by_name,
          u.email AS booked_by_email
         FROM bookings bk
         LEFT JOIN users u
           ON bk.user_id = u.user_id
         WHERE bk.resource_id = ?
         ORDER BY bk.booking_date DESC, bk.start_time DESC
         LIMIT 10`,
        [resourceId]
      ),
      db.query(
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
          u.name AS reported_by_name
         FROM maintenance_tickets mt
         LEFT JOIN users u
           ON mt.reported_by = u.user_id
         WHERE mt.resource_id = ?
           AND mt.institution_id = ?
         ORDER BY mt.created_at DESC
         LIMIT 10`,
        [resourceId, institution_id]
      ),
      db.query(
        `SELECT
          COUNT(*) AS total_bookings_count,
          SUM(CASE WHEN status IN ('pending', 'approved') THEN 1 ELSE 0 END) AS active_bookings_count
         FROM bookings
         WHERE resource_id = ?`,
        [resourceId]
      )
    ])

    const activeCount = Number(bookingCounts[0]?.active_bookings_count) || 0
    const totalCount = Number(bookingCounts[0]?.total_bookings_count) || 0
    const openMaintenanceCount = maintenanceTickets.filter((t) =>
      ['open', 'reported', 'assigned', 'in_progress'].includes(
        String(t.status || '').toLowerCase()
      )
    ).length

    res.json({
      resource: {
        ...resources[0],
        active_bookings_count: activeCount,
        total_bookings_count: totalCount,
        open_maintenance_count: openMaintenanceCount,
        is_currently_booked: activeCount > 0
      },
      bookings,
      maintenance_tickets: maintenanceTickets
    })
  } catch (error) {
    console.error('Get resource details error:', error)
    res.status(500).json({
      message: 'Failed to fetch resource details'
    })
  }
}


// GET BLOCKS
const getBlocks = async (req, res) => {
  try {
    const institution_id = req.user.institution_id

    const [blocks] = await db.query(
      `SELECT
        block_id,
        block_name,
        description
       FROM blocks
       WHERE institution_id = ?
       ORDER BY block_name ASC`,
      [institution_id]
    )

    res.json({ blocks })
  } catch (error) {
    console.error('Get blocks error:', error)
    res.status(500).json({
      message: 'Failed to fetch blocks'
    })
  }
}


// CREATE RESOURCE
const createResource = async (req, res) => {
  try {
    const institution_id = req.user.institution_id

    const {
      resource_name,
      resource_type,
      block_id,
      floor_number,
      room_number,
      location,
      capacity,
      description,
      availability_status,
      is_bookable
    } = req.body

    if (!resource_name?.trim() || !resource_type?.trim()) {
      return res.status(400).json({
        message: 'Resource name and resource type are required'
      })
    }

    const allowedStatuses = [
      'available',
      'unavailable',
      'maintenance'
    ]

    const status = availability_status || 'available'

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid availability status'
      })
    }

    // Verify selected block belongs to this institution
    if (block_id) {
      const [blocks] = await db.query(
        `SELECT block_id
         FROM blocks
         WHERE block_id = ?
         AND institution_id = ?`,
        [block_id, institution_id]
      )

      if (blocks.length === 0) {
        return res.status(400).json({
          message: 'Invalid block'
        })
      }
    }

    const floorValue = normalizeFloorNumber(floor_number)
    const capacityCheck = normalizeCapacity(capacity)

    if (!capacityCheck.valid) {
      return res.status(400).json({
        message: 'Capacity must be a non-negative whole number'
      })
    }

    const [result] = await db.query(
      `INSERT INTO resources
       (
         institution_id,
         block_id,
         floor_number,
         room_number,
         resource_name,
         resource_type,
         location,
         capacity,
         description,
         availability_status,
         is_bookable
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        institution_id,
        block_id || null,
        floorValue,
        room_number?.trim() || null,
        resource_name.trim(),
        resource_type.trim(),
        location?.trim() || null,
        capacityCheck.value,
        description?.trim() || null,
        status,
        is_bookable !== undefined ? Boolean(is_bookable) : false
      ]
    )

    res.status(201).json({
      message: 'Resource created successfully',
      resource_id: result.insertId
    })
  } catch (error) {
    console.error('Create resource error:', error)
    res.status(500).json({
      message: 'Failed to create resource'
    })
  }
}


// UPDATE RESOURCE
const updateResource = async (req, res) => {
  try {
    const institution_id = req.user.institution_id
    const { resource_id } = req.params

    const {
      resource_name,
      resource_type,
      block_id,
      floor_number,
      room_number,
      location,
      capacity,
      description,
      availability_status,
      is_bookable
    } = req.body

    if (!resource_name?.trim() || !resource_type?.trim()) {
      return res.status(400).json({
        message: 'Resource name and resource type are required'
      })
    }

    const allowedStatuses = [
      'available',
      'unavailable',
      'maintenance'
    ]

    const status = availability_status || 'available'

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: 'Invalid availability status'
      })
    }

    // Verify resource belongs to this institution
    const [existing] = await db.query(
      `SELECT resource_id
       FROM resources
       WHERE resource_id = ?
       AND institution_id = ?`,
      [resource_id, institution_id]
    )

    if (existing.length === 0) {
      return res.status(404).json({
        message: 'Resource not found'
      })
    }

    // Verify selected block belongs to this institution
    if (block_id) {
      const [blocks] = await db.query(
        `SELECT block_id
         FROM blocks
         WHERE block_id = ?
         AND institution_id = ?`,
        [block_id, institution_id]
      )

      if (blocks.length === 0) {
        return res.status(400).json({
          message: 'Invalid block'
        })
      }
    }

    const floorValue = normalizeFloorNumber(floor_number)
    const capacityCheck = normalizeCapacity(capacity)

    if (!capacityCheck.valid) {
      return res.status(400).json({
        message: 'Capacity must be a non-negative whole number'
      })
    }

    await db.query(
      `UPDATE resources
       SET
         resource_name = ?,
         resource_type = ?,
         block_id = ?,
         floor_number = ?,
         room_number = ?,
         location = ?,
         capacity = ?,
         description = ?,
         availability_status = ?,
         is_bookable = ?
       WHERE resource_id = ?
       AND institution_id = ?`,
      [
        resource_name.trim(),
        resource_type.trim(),
        block_id || null,
        floorValue,
        room_number?.trim() || null,
        location?.trim() || null,
        capacityCheck.value,
        description?.trim() || null,
        status,
        is_bookable !== undefined ? Boolean(is_bookable) : false,
        resource_id,
        institution_id
      ]
    )

    res.json({
      message: 'Resource updated successfully'
    })
  } catch (error) {
    console.error('Update resource error:', error)
    res.status(500).json({
      message: 'Failed to update resource'
    })
  }
}


// CHANGE RESOURCE STATUS
const updateResourceStatus = async (req, res) => {
  try {
    const institution_id = req.user.institution_id
    const { resource_id } = req.params
    const { availability_status } = req.body

    const allowedStatuses = [
      'available',
      'unavailable',
      'maintenance'
    ]

    if (!allowedStatuses.includes(availability_status)) {
      return res.status(400).json({
        message: 'Invalid availability status'
      })
    }

    const [result] = await db.query(
      `UPDATE resources
       SET availability_status = ?
       WHERE resource_id = ?
       AND institution_id = ?`,
      [
        availability_status,
        resource_id,
        institution_id
      ]
    )

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Resource not found'
      })
    }

    res.json({
      message: 'Resource status updated successfully'
    })
  } catch (error) {
    console.error('Update resource status error:', error)
    res.status(500).json({
      message: 'Failed to update resource status'
    })
  }
}


// DELETE RESOURCE
const deleteResource = async (req, res) => {
  try {
    const institution_id = req.user.institution_id
    const resourceId = Number(req.params.resource_id)

    if (!Number.isInteger(resourceId) || resourceId <= 0) {
      return res.status(400).json({
        message: 'Invalid resource ID'
      })
    }

    const [existing] = await db.query(
      `SELECT resource_id, resource_name
       FROM resources
       WHERE resource_id = ?
         AND institution_id = ?
       LIMIT 1`,
      [resourceId, institution_id]
    )

    if (existing.length === 0) {
      return res.status(404).json({
        message: 'Resource not found'
      })
    }

    const [bookings] = await db.query(
      `SELECT COUNT(*) AS booking_count
       FROM bookings
       WHERE resource_id = ?`,
      [resourceId]
    )

    if (Number(bookings[0]?.booking_count) > 0) {
      return res.status(409).json({
        message:
          'Cannot delete this resource because it has existing booking records. Set its status to Unavailable instead.'
      })
    }

    await db.query(
      `DELETE FROM resources
       WHERE resource_id = ?
         AND institution_id = ?`,
      [resourceId, institution_id]
    )

    res.json({
      message: 'Resource deleted successfully'
    })
  } catch (error) {
    console.error('Delete resource error:', error)
    res.status(500).json({
      message: 'Failed to delete resource'
    })
  }
}


module.exports = {
  getAllResources,
  getResourceDetails,
  getBlocks,
  createResource,
  updateResource,
  updateResourceStatus,
  deleteResource
}
