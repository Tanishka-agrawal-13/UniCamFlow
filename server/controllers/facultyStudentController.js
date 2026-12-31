
const db = require('../config/db')
const bcrypt = require('bcryptjs')

const getMyPrograms = async (req, res) => {
  try {
    const [programs] = await db.query(
      `SELECT
        p.program_id,
        p.program_name,
        p.program_code,
        ad.department_name
       FROM faculty_programs fp
       JOIN academic_programs p ON p.program_id = fp.program_id
       JOIN academic_departments ad
         ON ad.academic_department_id = p.academic_department_id
       WHERE fp.faculty_id = ?
         AND p.institution_id = ?
         AND p.is_active = 1
       ORDER BY p.program_name`,
      [req.user.user_id, req.user.institution_id]
    )

    res.json({ programs })
  } catch (error) {
    console.error('Faculty programs error:', error)
    res.status(500).json({ message: 'Failed to fetch assigned programs' })
  }
}

const getStudents = async (req, res) => {
  try {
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
       JOIN faculty_programs fp ON fp.program_id = u.program_id
       JOIN academic_programs p ON p.program_id = u.program_id
       JOIN academic_departments ad
         ON ad.academic_department_id = p.academic_department_id
       WHERE fp.faculty_id = ?
         AND u.institution_id = ?
         AND u.role = 'student'
         AND (
           u.name LIKE ?
           OR u.email LIKE ?
           OR COALESCE(u.student_id, '') LIKE ?
         )
       ORDER BY u.created_at DESC`,
      [
        req.user.user_id,
        req.user.institution_id,
        `%${search}%`,
        `%${search}%`,
        `%${search}%`
      ]
    )

    res.json({ students })
  } catch (error) {
    console.error('Faculty get students error:', error)
    res.status(500).json({ message: 'Failed to fetch students' })
  }
}

const hasAssignedProgram = async (facultyId, programId, institutionId) => {
  const [rows] = await db.query(
    `SELECT fp.program_id
     FROM faculty_programs fp
     JOIN academic_programs p ON p.program_id = fp.program_id
     WHERE fp.faculty_id = ?
       AND fp.program_id = ?
       AND p.institution_id = ?
       AND p.is_active = 1`,
    [facultyId, programId, institutionId]
  )

  return rows.length > 0
}

const createStudent = async (req, res) => {
  try {
    const institutionId = req.user.institution_id
    const facultyId = req.user.user_id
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

    if (!(await hasAssignedProgram(facultyId, Number(program_id), institutionId))) {
      return res.status(403).json({
        message: 'You are not assigned to this academic program'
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
    console.error('Faculty create student error:', error)
    res.status(500).json({ message: 'Failed to create student' })
  }
}

const updateStudent = async (req, res) => {
  try {
    const institutionId = req.user.institution_id
    const facultyId = req.user.user_id
    const userId = Number(req.params.user_id)
    const { name, email, student_id, program_id } = req.body

    if (!name?.trim() || !email?.trim() || !program_id) {
      return res.status(400).json({
        message: 'Name, email and academic program are required'
      })
    }

    const [students] = await db.query(
      `SELECT u.user_id
       FROM users u
       JOIN faculty_programs fp ON fp.program_id = u.program_id
       WHERE u.user_id = ?
         AND u.institution_id = ?
         AND u.role = 'student'
         AND fp.faculty_id = ?`,
      [userId, institutionId, facultyId]
    )

    if (!students.length) {
      return res.status(404).json({
        message: 'Student not found in your assigned programs'
      })
    }

    if (!(await hasAssignedProgram(facultyId, Number(program_id), institutionId))) {
      return res.status(403).json({
        message: 'You are not assigned to this academic program'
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
    console.error('Faculty update student error:', error)
    res.status(500).json({ message: 'Failed to update student' })
  }
}

const updateStudentStatus = async (req, res) => {
  try {
    const userId = Number(req.params.user_id)
    const isActive = Number(req.body.is_active)

    if (![0, 1].includes(isActive)) {
      return res.status(400).json({ message: 'is_active must be 0 or 1' })
    }

    const [result] = await db.query(
      `UPDATE users u
       JOIN faculty_programs fp ON fp.program_id = u.program_id
       SET u.is_active = ?
       WHERE u.user_id = ?
         AND u.institution_id = ?
         AND u.role = 'student'
         AND fp.faculty_id = ?`,
      [isActive, userId, req.user.institution_id, req.user.user_id]
    )

    if (!result.affectedRows) {
      return res.status(404).json({
        message: 'Student not found in your assigned programs'
      })
    }

    res.json({
      message: isActive
        ? 'Student account activated'
        : 'Student account deactivated'
    })
  } catch (error) {
    console.error('Faculty student status error:', error)
    res.status(500).json({ message: 'Failed to update student status' })
  }
}

module.exports = {
  getMyPrograms,
  getStudents,
  createStudent,
  updateStudent,
  updateStudentStatus
}
