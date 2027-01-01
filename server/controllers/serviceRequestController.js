const db = require('../config/db')
const createNotification = require('../utils/notificationHelper')

const createServiceRequest = async (req, res) => {
  try {
    const {
      department_id,
      category_id,
      subject,
      description,
      priority
    } = req.body

    const student_id = req.user.user_id
    const institution_id = req.user.institution_id

    if (!department_id || !category_id || !subject?.trim() || !description?.trim()) {
      return res.status(400).json({
        message: 'All required fields must be provided'
      })
    }

    const [departments] = await db.query(
      `SELECT department_id
       FROM departments
       WHERE department_id = ? AND institution_id = ?`,
      [department_id, institution_id]
    )

    if (!departments.length) {
      return res.status(400).json({ message: 'Invalid department' })
    }

    const [categories] = await db.query(
      `SELECT category_id
       FROM service_categories
       WHERE category_id = ?
       AND department_id = ?
       AND active = TRUE`,
      [category_id, department_id]
    )

    if (!categories.length) {
      return res.status(400).json({ message: 'Invalid service category' })
    }

    const allowedPriorities = ['low', 'medium', 'high', 'urgent']
    const selectedPriority = priority || 'medium'

    if (!allowedPriorities.includes(selectedPriority)) {
      return res.status(400).json({ message: 'Invalid priority' })
    }

    const [result] = await db.query(
      `INSERT INTO service_requests
       (student_id, department_id, category_id, subject, description, priority)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        student_id,
        department_id,
        category_id,
        subject.trim(),
        description.trim(),
        selectedPriority
      ]
    )

    try {
      await createNotification({
        user_id: student_id,
        title: 'Service Request Submitted',
        message: `Your service request "${subject.trim()}" has been submitted successfully.`,
        notification_type: 'service_request',
        reference_id: result.insertId
      })
    } catch (notificationError) {
      console.error('Service request notification error:', notificationError)
    }

    res.status(201).json({
      message: 'Service request created successfully',
      request_id: result.insertId
    })
  } catch (error) {
    console.error('Create service request error:', error)
    res.status(500).json({ message: 'Failed to create service request' })
  }
}

const getMyServiceRequests = async (req, res) => {
  try {
    const student_id = req.user.user_id

    const [requests] = await db.query(
      `SELECT
        sr.request_id, sr.subject, sr.description, sr.status,
        sr.priority, sr.created_at, sr.updated_at, sr.resolved_at,
        d.department_name, sc.category_name
       FROM service_requests sr
       JOIN departments d ON sr.department_id = d.department_id
       JOIN service_categories sc ON sr.category_id = sc.category_id
       WHERE sr.student_id = ?
       ORDER BY sr.created_at DESC`,
      [student_id]
    )

    const [updates] = await db.query(
      `SELECT
        ru.update_id, ru.request_id, ru.status, ru.remarks,
        ru.created_at, u.name AS updated_by, u.role AS updated_by_role
       FROM request_updates ru
       JOIN users u ON ru.staff_id = u.user_id
       JOIN service_requests sr ON ru.request_id = sr.request_id
       WHERE sr.student_id = ?
       ORDER BY ru.created_at DESC`,
      [student_id]
    )

    const history = new Map()

    updates.forEach((update) => {
      const items = history.get(update.request_id) || []
      items.push(update)
      history.set(update.request_id, items)
    })

    requests.forEach((request) => {
      request.updates = history.get(request.request_id) || []
    })

    res.json({ requests })
  } catch (error) {
    console.error('Get service requests error:', error)
    res.status(500).json({ message: 'Failed to fetch service requests' })
  }
}

const getDepartments = async (req, res) => {
  try {
    const [departments] = await db.query(
      `SELECT department_id, department_name, description
       FROM departments
       WHERE institution_id = ?
       ORDER BY
         CASE WHEN department_name = 'Other / Not Listed' THEN 1 ELSE 0 END,
         department_name ASC`,
      [req.user.institution_id]
    )

    res.json({ departments })
  } catch (error) {
    console.error('Get departments error:', error)
    res.status(500).json({ message: 'Failed to fetch departments' })
  }
}

const getCategories = async (req, res) => {
  try {
    const { department_id } = req.query

    if (!department_id) {
      return res.status(400).json({ message: 'Department is required' })
    }

    const [categories] = await db.query(
      `SELECT sc.category_id, sc.category_name, sc.description
       FROM service_categories sc
       JOIN departments d ON sc.department_id = d.department_id
       WHERE sc.department_id = ?
       AND d.institution_id = ?
       AND sc.active = TRUE
       ORDER BY sc.category_name ASC`,
      [department_id, req.user.institution_id]
    )

    res.json({ categories })
  } catch (error) {
    console.error('Get categories error:', error)
    res.status(500).json({ message: 'Failed to fetch service categories' })
  }
}

module.exports = {
  createServiceRequest,
  getMyServiceRequests,
  getDepartments,
  getCategories
}