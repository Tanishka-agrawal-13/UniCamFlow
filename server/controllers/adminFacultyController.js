
const db = require('../config/db')
const bcrypt = require('bcryptjs')

const normalizeProgramIds = (program_ids) => {
  if (!Array.isArray(program_ids)) return null

  const ids = [...new Set(program_ids.map(Number))]

  if (ids.some(id => !Number.isInteger(id) || id <= 0)) {
    return null
  }

  return ids
}

const validatePrograms = async (program_ids, institution_id, connection) => {
  if (!program_ids.length) return true

  const placeholders = program_ids.map(() => '?').join(',')

  const [programs] = await connection.query(
    `SELECT program_id
     FROM academic_programs
     WHERE program_id IN (${placeholders})
       AND institution_id = ?
       AND is_active = 1`,
    [...program_ids, institution_id]
  )

  return programs.length === program_ids.length
}

const saveFacultyPrograms = async (user_id, program_ids, connection) => {
  await connection.query(
    'DELETE FROM faculty_programs WHERE faculty_id = ?',
    [user_id]
  )

  for (const program_id of program_ids) {
    await connection.query(
      `INSERT INTO faculty_programs (faculty_id, program_id)
       VALUES (?, ?)`,
      [user_id, program_id]
    )
  }
}

const getFaculty = async (req, res) => {
  try {
    const search = String(req.query.search || '').trim()

    const [faculty] = await db.query(
      `SELECT
        u.user_id,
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
         AND u.role = 'staff'
         AND (
           u.name LIKE ?
           OR u.email LIKE ?
           OR COALESCE(d.department_name, '') LIKE ?
         )
       ORDER BY u.created_at DESC`,
      [
        req.user.institution_id,
        `%${search}%`,
        `%${search}%`,
        `%${search}%`
      ]
    )

    if (faculty.length) {
      const facultyIds = faculty.map(member => member.user_id)
      const placeholders = facultyIds.map(() => '?').join(',')

      const [assignments] = await db.query(
        `SELECT
          fp.faculty_id,
          ap.program_id,
          ap.program_name,
          ap.academic_department_id,
          ad.department_name AS academic_department_name
         FROM faculty_programs fp
         JOIN academic_programs ap
           ON fp.program_id = ap.program_id
         JOIN academic_departments ad
           ON ap.academic_department_id = ad.academic_department_id
         WHERE fp.faculty_id IN (${placeholders})`,
        facultyIds
      )

      faculty.forEach(member => {
        member.programs = assignments
          .filter(item => item.faculty_id === member.user_id)
          .map(item => ({
            program_id: item.program_id,
            program_name: item.program_name,
            academic_department_id: item.academic_department_id,
            academic_department_name: item.academic_department_name
          }))
      })
    }

    res.json({ faculty })
  } catch (error) {
    console.error('Get faculty error:', error)
    res.status(500).json({ message: 'Failed to fetch faculty' })
  }
}

const createFaculty = async (req, res) => {
  const connection = await db.getConnection()

  try {
    const { name, email, password, department_id } = req.body
    const program_ids = normalizeProgramIds(req.body.program_ids)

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

    if (!program_ids) {
      return res.status(400).json({
        message: 'Invalid program selection'
      })
    }

    const institution_id = req.user.institution_id
    const cleanEmail = email.trim().toLowerCase()

    if (department_id) {
      const [departments] = await connection.query(
        `SELECT department_id FROM departments
         WHERE department_id = ? AND institution_id = ?`,
        [department_id, institution_id]
      )

      if (!departments.length) {
        return res.status(400).json({ message: 'Invalid department' })
      }
    }

    const validPrograms = await validatePrograms(
      program_ids,
      institution_id,
      connection
    )

    if (!validPrograms) {
      return res.status(400).json({
        message: 'One or more selected programs are invalid or inactive'
      })
    }

    const [existing] = await connection.query(
      'SELECT user_id FROM users WHERE email = ?',
      [cleanEmail]
    )

    if (existing.length) {
      return res.status(409).json({
        message: 'An account with this email already exists'
      })
    }

    const password_hash = await bcrypt.hash(password, 12)

    await connection.beginTransaction()

    const [result] = await connection.query(
      `INSERT INTO users
       (institution_id, name, email, password_hash, role, department_id, is_active)
       VALUES (?, ?, ?, ?, 'staff', ?, 1)`,
      [
        institution_id,
        name.trim(),
        cleanEmail,
        password_hash,
        department_id || null
      ]
    )

    await saveFacultyPrograms(result.insertId, program_ids, connection)

    await connection.commit()

    res.status(201).json({
      message: 'Faculty account created successfully',
      user_id: result.insertId
    })
  } catch (error) {
    await connection.rollback()
    console.error('Create faculty error:', error)
    res.status(500).json({ message: 'Failed to create faculty account' })
  } finally {
    connection.release()
  }
}

const updateFaculty = async (req, res) => {
  const connection = await db.getConnection()

  try {
    const user_id = Number(req.params.user_id)
    const institution_id = req.user.institution_id
    const { name, email, department_id } = req.body
    const program_ids = normalizeProgramIds(req.body.program_ids)

    if (!name?.trim() || !email?.trim()) {
      return res.status(400).json({
        message: 'Name and email are required'
      })
    }

    if (!program_ids) {
      return res.status(400).json({
        message: 'Invalid program selection'
      })
    }

    const [faculty] = await connection.query(
      `SELECT user_id FROM users
       WHERE user_id = ? AND institution_id = ? AND role = 'staff'`,
      [user_id, institution_id]
    )

    if (!faculty.length) {
      return res.status(404).json({ message: 'Faculty member not found' })
    }

    if (department_id) {
      const [departments] = await connection.query(
        `SELECT department_id FROM departments
         WHERE department_id = ? AND institution_id = ?`,
        [department_id, institution_id]
      )

      if (!departments.length) {
        return res.status(400).json({ message: 'Invalid department' })
      }
    }

    const validPrograms = await validatePrograms(
      program_ids,
      institution_id,
      connection
    )

    if (!validPrograms) {
      return res.status(400).json({
        message: 'One or more selected programs are invalid or inactive'
      })
    }

    const cleanEmail = email.trim().toLowerCase()

    const [duplicates] = await connection.query(
      `SELECT user_id FROM users
       WHERE email = ? AND user_id != ?`,
      [cleanEmail, user_id]
    )

    if (duplicates.length) {
      return res.status(409).json({
        message: 'This email is already being used'
      })
    }

    await connection.beginTransaction()

    await connection.query(
      `UPDATE users
       SET name = ?, email = ?, department_id = ?
       WHERE user_id = ? AND institution_id = ? AND role = 'staff'`,
      [
        name.trim(),
        cleanEmail,
        department_id || null,
        user_id,
        institution_id
      ]
    )

    await saveFacultyPrograms(user_id, program_ids, connection)

    await connection.commit()

    res.json({ message: 'Faculty details updated successfully' })
  } catch (error) {
    await connection.rollback()
    console.error('Update faculty error:', error)
    res.status(500).json({ message: 'Failed to update faculty details' })
  } finally {
    connection.release()
  }
}

const updateFacultyStatus = async (req, res) => {
  try {
    const user_id = Number(req.params.user_id)
    const is_active = Number(req.body.is_active)

    if (![0, 1].includes(is_active)) {
      return res.status(400).json({
        message: 'is_active must be 0 or 1'
      })
    }

    const [result] = await db.query(
      `UPDATE users
       SET is_active = ?
       WHERE user_id = ?
         AND institution_id = ?
         AND role = 'staff'`,
      [is_active, user_id, req.user.institution_id]
    )

    if (!result.affectedRows) {
      return res.status(404).json({ message: 'Faculty member not found' })
    }

    res.json({
      message: is_active
        ? 'Faculty account activated'
        : 'Faculty account deactivated'
    })
  } catch (error) {
    console.error('Faculty status error:', error)
    res.status(500).json({ message: 'Failed to update faculty status' })
  }
}

module.exports = {
  getFaculty,
  createFaculty,
  updateFaculty,
  updateFacultyStatus
}
