
const db = require('../config/db')
const bcrypt = require('bcryptjs')

const validateProgram = async (programId, institutionId) => {
  if (!programId) return false

  const [rows] = await db.query(
    `SELECT program_id
     FROM academic_programs
     WHERE program_id = ?
       AND institution_id = ?
       AND is_active = 1`,
    [programId, institutionId]
  )

  return rows.length > 0
}

const getStudents = async (req, res) => {
  try {
    const institutionId = req.user.institution_id
    const search = String(req.query.search || '').trim()

    const [students] = await db.query(
      `SELECT
        u.user_id,
        u.student_id,
        u.name,
        u.email,
        u.program_id,
        u.is_active,
        u.created_at,
        p.program_name,
        p.program_code,
        ad.department_name AS academic_department_name
       FROM users u
       LEFT JOIN academic_programs p
         ON p.program_id = u.program_id
       LEFT JOIN academic_departments ad
         ON ad.academic_department_id = p.academic_department_id
       WHERE u.institution_id = ?
         AND u.role = 'student'
         AND (
           u.name LIKE ?
           OR u.email LIKE ?
           OR COALESCE(u.student_id, '') LIKE ?
         )
       ORDER BY u.created_at DESC`,
      [institutionId, `%${search}%`, `%${search}%`, `%${search}%`]
    )

    res.json({ students })
  } catch (error) {
    console.error('Get students error:', error)
    res.status(500).json({ message: 'Failed to fetch students' })
  }
}

const createStudent = async (req, res) => {
  try {
    const institutionId = req.user.institution_id
    const { name, email, password, student_id, program_id } = req.body

    if (!name?.trim() || !email?.trim() || !password || !program_id) {
      return res.status(400).json({
        message: 'Name, email, password and academic program are required'
      })
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters'
      })
    }

    if (!(await validateProgram(program_id, institutionId))) {
      return res.status(400).json({
        message: 'Invalid or inactive academic program'
      })
    }

    const cleanEmail = email.trim().toLowerCase()

    const [existing] = await db.query(
      'SELECT user_id FROM users WHERE email = ?',
      [cleanEmail]
    )

    if (existing.length) {
      return res.status(409).json({
        message: 'An account with this email already exists'
      })
    }

    const passwordHash = await bcrypt.hash(password, 12)

    const [result] = await db.query(
      `INSERT INTO users
       (institution_id, student_id, name, email, password_hash,
        role, department_id, program_id, is_active)
       VALUES (?, ?, ?, ?, ?, 'student', NULL, ?, 1)`,
      [
        institutionId,
        student_id?.trim() || null,
        name.trim(),
        cleanEmail,
        passwordHash,
        Number(program_id)
      ]
    )

    res.status(201).json({
      message: 'Student created successfully',
      user_id: result.insertId
    })
  } catch (error) {
    console.error('Create student error:', error)
    res.status(500).json({ message: 'Failed to create student' })
  }
}

const updateStudent = async (req, res) => {
  try {
    const institutionId = req.user.institution_id
    const userId = Number(req.params.user_id)
    const { name, email, student_id, program_id } = req.body

    if (!name?.trim() || !email?.trim() || !program_id) {
      return res.status(400).json({
        message: 'Name, email and academic program are required'
      })
    }

    const [students] = await db.query(
      `SELECT user_id FROM users
       WHERE user_id = ?
         AND institution_id = ?
         AND role = 'student'`,
      [userId, institutionId]
    )

    if (!students.length) {
      return res.status(404).json({ message: 'Student not found' })
    }

    if (!(await validateProgram(program_id, institutionId))) {
      return res.status(400).json({
        message: 'Invalid or inactive academic program'
      })
    }

    const cleanEmail = email.trim().toLowerCase()

    const [duplicates] = await db.query(
      `SELECT user_id FROM users
       WHERE email = ? AND user_id != ?`,
      [cleanEmail, userId]
    )

    if (duplicates.length) {
      return res.status(409).json({
        message: 'This email is already being used'
      })
    }

    await db.query(
      `UPDATE users
       SET name = ?,
           email = ?,
           student_id = ?,
           program_id = ?,
           department_id = NULL
       WHERE user_id = ?
         AND institution_id = ?
         AND role = 'student'`,
      [
        name.trim(),
        cleanEmail,
        student_id?.trim() || null,
        Number(program_id),
        userId,
        institutionId
      ]
    )

    res.json({ message: 'Student updated successfully' })
  } catch (error) {
    console.error('Update student error:', error)
    res.status(500).json({ message: 'Failed to update student' })
  }
}

const updateStudentStatus = async (req, res) => {
  try {
    const institutionId = req.user.institution_id
    const userId = Number(req.params.user_id)
    const isActive = Number(req.body.is_active)

    if (![0, 1].includes(isActive)) {
      return res.status(400).json({
        message: 'is_active must be 0 or 1'
      })
    }

    const [result] = await db.query(
      `UPDATE users
       SET is_active = ?
       WHERE user_id = ?
         AND institution_id = ?
         AND role = 'student'`,
      [isActive, userId, institutionId]
    )

    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Student not found' })
    }

    res.json({
      message: isActive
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
