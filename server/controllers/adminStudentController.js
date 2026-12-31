const db = require('../config/db')
const bcrypt = require('bcryptjs')

const getStudents = async (req, res) => {
  try {
    const institution_id = req.user.institution_id
    const search = String(req.query.search || '').trim()

    const [students] = await db.query(
      `SELECT
        u.user_id,
        u.student_id,
        u.name,
        u.email,
        u.department_id,
        u.is_active,
        u.created_at,
        d.department_name
       FROM users u
       LEFT JOIN departments d
         ON u.department_id = d.department_id
       WHERE u.institution_id = ?
       AND u.role = 'student'
       AND (
         u.name LIKE ?
         OR u.email LIKE ?
         OR COALESCE(u.student_id, '') LIKE ?
       )
       ORDER BY u.created_at DESC`,
      [
        institution_id,
        `%${search}%`,
        `%${search}%`,
        `%${search}%`
      ]
    )

    res.json({ students })
  } catch (error) {
    console.error('Get students error:', error)

    res.status(500).json({
      message: 'Failed to fetch students'
    })
  }
}

const createStudent = async (req, res) => {
  try {
    const institution_id = req.user.institution_id
    const {
      name,
      email,
      password,
      student_id,
      department_id
    } = req.body

    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        message: 'Name, email and password are required'
      })
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters'
      })
    }

    if (department_id) {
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
    }

    const cleanEmail = email.trim().toLowerCase()

    const [existing] = await db.query(
      `SELECT user_id FROM users WHERE email = ?`,
      [cleanEmail]
    )

    if (existing.length > 0) {
      return res.status(409).json({
        message: 'An account with this email already exists'
      })
    }

    const password_hash = await bcrypt.hash(password, 12)

    const [result] = await db.query(
      `INSERT INTO users
       (
         institution_id,
         student_id,
         name,
         email,
         password_hash,
         role,
         department_id,
         is_active
       )
       VALUES (?, ?, ?, ?, ?, 'student', ?, 1)`,
      [
        institution_id,
        student_id?.trim() || null,
        name.trim(),
        cleanEmail,
        password_hash,
        department_id || null
      ]
    )

    res.status(201).json({
      message: 'Student created successfully',
      user_id: result.insertId
    })
  } catch (error) {
    console.error('Create student error:', error)

    res.status(500).json({
      message: 'Failed to create student'
    })
  }
}

const updateStudent = async (req, res) => {
  try {
    const institution_id = req.user.institution_id
    const user_id = Number(req.params.user_id)

    const {
      name,
      email,
      student_id,
      department_id
    } = req.body

    if (!name?.trim() || !email?.trim()) {
      return res.status(400).json({
        message: 'Name and email are required'
      })
    }

    const [students] = await db.query(
      `SELECT user_id
       FROM users
       WHERE user_id = ?
       AND institution_id = ?
       AND role = 'student'`,
      [user_id, institution_id]
    )

    if (students.length === 0) {
      return res.status(404).json({
        message: 'Student not found'
      })
    }

    if (department_id) {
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
    }

    const cleanEmail = email.trim().toLowerCase()

    const [duplicates] = await db.query(
      `SELECT user_id
       FROM users
       WHERE email = ?
       AND user_id != ?`,
      [cleanEmail, user_id]
    )

    if (duplicates.length > 0) {
      return res.status(409).json({
        message: 'This email is already being used'
      })
    }

    await db.query(
      `UPDATE users
       SET name = ?,
           email = ?,
           student_id = ?,
           department_id = ?
       WHERE user_id = ?
       AND institution_id = ?
       AND role = 'student'`,
      [
        name.trim(),
        cleanEmail,
        student_id?.trim() || null,
        department_id || null,
        user_id,
        institution_id
      ]
    )

    res.json({
      message: 'Student updated successfully'
    })
  } catch (error) {
    console.error('Update student error:', error)

    res.status(500).json({
      message: 'Failed to update student'
    })
  }
}

const updateStudentStatus = async (req, res) => {
  try {
    const institution_id = req.user.institution_id
    const user_id = Number(req.params.user_id)
    const is_active = Number(req.body.is_active)

    if (![0, 1].includes(is_active)) {
      return res.status(400).json({
        message: 'is_active must be 0 or 1'
      })
    }

    if (user_id === Number(req.user.user_id)) {
      return res.status(400).json({
        message: 'You cannot change your own account status here'
      })
    }

    const [result] = await db.query(
      `UPDATE users
       SET is_active = ?
       WHERE user_id = ?
       AND institution_id = ?
       AND role = 'student'`,
      [is_active, user_id, institution_id]
    )

    if (result.affectedRows === 0) {
      return res.status(404).json({
        message: 'Student not found'
      })
    }

    res.json({
      message: is_active
        ? 'Student account activated'
        : 'Student account deactivated'
    })
  } catch (error) {
    console.error('Update student status error:', error)

    res.status(500).json({
      message: 'Failed to update student status'
    })
  }
}

module.exports = {
  getStudents,
  createStudent,
  updateStudent,
  updateStudentStatus
}