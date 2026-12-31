
const db = require('../config/db')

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
        r.created_at
       FROM resources r
       LEFT JOIN blocks b
         ON r.block_id = b.block_id
       WHERE r.institution_id = ?
       ORDER BY r.resource_name ASC`,
      [institution_id]
    )

    res.json({ resources })
  } catch (error) {
    console.error('Get resources error:', error)
    res.status(500).json({
      message: 'Failed to fetch resources'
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
        floor_number ?? null,
        room_number || null,
        resource_name.trim(),
        resource_type.trim(),
        location || null,
        capacity ?? null,
        description || null,
        status,
        is_bookable !== undefined ? is_bookable : false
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
        floor_number ?? null,
        room_number || null,
        location || null,
        capacity ?? null,
        description || null,
        status,
        is_bookable !== undefined ? is_bookable : false,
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


module.exports = {
  getAllResources,
  getBlocks,
  createResource,
  updateResource,
  updateResourceStatus
}
