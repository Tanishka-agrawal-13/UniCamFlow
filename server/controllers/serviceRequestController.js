const db = require('../config/db')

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

    if (
      !department_id ||
      !category_id ||
      !subject ||
      !description
    ) {
      return res.status(400).json({
        message: 'All required fields must be provided'
      })
    }

    // Verify department belongs to the same institution
    const [departments] = await db.query(
      `SELECT department_id
       FROM departments
       WHERE department_id = ?
       AND institution_id = ?`,
      [department_id, institution_id]
    )

    if (departments.length === 0) {
      return res.status(400).json({
        message: 'Invalid department'
      })
    }

    // Verify category belongs to selected department
    const [categories] = await db.query(
      `SELECT category_id
       FROM service_categories
       WHERE category_id = ?
       AND department_id = ?
       AND active = TRUE`,
      [category_id, department_id]
    )

    if (categories.length === 0) {
      return res.status(400).json({
        message: 'Invalid service category'
      })
    }

    const [result] = await db.query(
      `INSERT INTO service_requests
       (
         student_id,
         department_id,
         category_id,
         subject,
         description,
         priority
       )
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        student_id,
        department_id,
        category_id,
        subject,
        description,
        priority || 'medium'
      ]
    )

    res.status(201).json({
      message: 'Service request created successfully',
      request_id: result.insertId
    })

  } catch (error) {
    console.error(error)

    res.status(500).json({
      message: 'Failed to create service request'
    })
  }
}


const getMyServiceRequests = async (req, res) => {
  try {
    const student_id = req.user.user_id

    const [requests] = await db.query(
      `SELECT
        sr.request_id,
        sr.subject,
        sr.description,
        sr.status,
        sr.priority,
        sr.created_at,
        sr.updated_at,
        sr.resolved_at,
        d.department_name,
        sc.category_name
       FROM service_requests sr
       JOIN departments d
         ON sr.department_id = d.department_id
       JOIN service_categories sc
         ON sr.category_id = sc.category_id
       WHERE sr.student_id = ?
       ORDER BY sr.created_at DESC`,
      [student_id]
    )

    res.json({
      requests
    })

  } catch (error) {
    console.error(error)

    res.status(500).json({
      message: 'Failed to fetch service requests'
    })
  }
}


const getDepartments = async (req, res) => {
  try {
    const institution_id = req.user.institution_id

 const [departments] = await db.query(
  `SELECT department_id, department_name, description
   FROM departments
   WHERE institution_id = ?
   ORDER BY
     CASE
       WHEN department_name = 'Other / Not Listed' THEN 1
       ELSE 0
     END,
     department_name ASC`,
  [institution_id]
 )

    res.json({
      departments
    })

  } catch (error) {
    console.error(error)

    res.status(500).json({
      message: 'Failed to fetch departments'
    })
  }
}

const getCategories = async (req, res) => {
  try {
    const { department_id } = req.query
    const institution_id = req.user.institution_id

    if (!department_id) {
      return res.status(400).json({
        message: 'Department is required'
      })
    }

    const [categories] = await db.query(
      `SELECT
        sc.category_id,
        sc.category_name,
        sc.description
       FROM service_categories sc
       JOIN departments d
         ON sc.department_id = d.department_id
       WHERE sc.department_id = ?
       AND d.institution_id = ?
       AND sc.active = TRUE
       ORDER BY sc.category_name ASC`,
      [department_id, institution_id]
    )

    res.json({
      categories
    })

  } catch (error) {
    console.error(error)

    res.status(500).json({
      message: 'Failed to fetch service categories'
    })
  }
}

module.exports = {
  createServiceRequest,
  getMyServiceRequests,
  getDepartments,
  getCategories
}