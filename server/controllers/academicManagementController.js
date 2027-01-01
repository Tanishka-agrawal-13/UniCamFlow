
const db = require('../config/db')

const getAcademicData = async (req, res) => {
  try {
    const institution_id = req.user.institution_id

    const [departments] = await db.query(
      `SELECT academic_department_id, department_name,
              description, is_active, created_at
       FROM academic_departments
       WHERE institution_id = ?
       ORDER BY department_name`,
      [institution_id]
    )

    const [programs] = await db.query(
      `SELECT p.program_id, p.academic_department_id,
              p.program_name, p.program_code,
              p.description, p.is_active, p.created_at,
              d.department_name
       FROM academic_programs p
       JOIN academic_departments d
         ON p.academic_department_id = d.academic_department_id
       WHERE p.institution_id = ?
       ORDER BY d.department_name, p.program_name`,
      [institution_id]
    )

    res.json({ departments, programs })
  } catch (error) {
    console.error('Get academic data error:', error)
    res.status(500).json({ message: 'Failed to fetch academic data' })
  }
}

const createDepartment = async (req, res) => {
  try {
    const { department_name, description } = req.body

    if (!department_name?.trim()) {
      return res.status(400).json({
        message: 'Department name is required'
      })
    }

    await db.query(
      `INSERT INTO academic_departments
       (institution_id, department_name, description)
       VALUES (?, ?, ?)`,
      [
        req.user.institution_id,
        department_name.trim(),
        description?.trim() || null
      ]
    )

    res.status(201).json({
      message: 'Academic department created successfully'
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'This academic department already exists'
      })
    }

    console.error('Create department error:', error)
    res.status(500).json({ message: 'Failed to create department' })
  }
}

const updateDepartment = async (req, res) => {
  try {
    const department_id = Number(req.params.department_id)
    const { department_name, description } = req.body

    if (!Number.isInteger(department_id) || department_id <= 0) {
      return res.status(400).json({
        message: 'Invalid department ID'
      })
    }

    if (!department_name?.trim()) {
      return res.status(400).json({
        message: 'Department name is required'
      })
    }

    const [result] = await db.query(
      `UPDATE academic_departments
       SET department_name = ?, description = ?
       WHERE academic_department_id = ? AND institution_id = ?`,
      [
        department_name.trim(),
        description?.trim() || null,
        department_id,
        req.user.institution_id
      ]
    )

    if (!result.affectedRows) {
      return res.status(404).json({
        message: 'Academic department not found'
      })
    }

    res.json({ message: 'Department updated successfully' })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'This academic department already exists'
      })
    }

    console.error('Update department error:', error)
    res.status(500).json({ message: 'Failed to update department' })
  }
}

const updateDepartmentStatus = async (req, res) => {
  try {
    const department_id = Number(req.params.department_id)
    const is_active = Number(req.body.is_active)

    if (!Number.isInteger(department_id) || department_id <= 0) {
      return res.status(400).json({
        message: 'Invalid department ID'
      })
    }

    if (![0, 1].includes(is_active)) {
      return res.status(400).json({
        message: 'is_active must be 0 or 1'
      })
    }

    const [result] = await db.query(
      `UPDATE academic_departments
       SET is_active = ?
       WHERE academic_department_id = ? AND institution_id = ?`,
      [is_active, department_id, req.user.institution_id]
    )

    if (!result.affectedRows) {
      return res.status(404).json({
        message: 'Academic department not found'
      })
    }

    res.json({
      message: is_active
        ? 'Department activated'
        : 'Department deactivated'
    })
  } catch (error) {
    console.error('Department status error:', error)
    res.status(500).json({ message: 'Failed to update department status' })
  }
}

const createProgram = async (req, res) => {
  try {
    const {
      academic_department_id,
      program_name,
      program_code,
      description
    } = req.body

    if (!academic_department_id || !program_name?.trim()) {
      return res.status(400).json({
        message: 'Department and program name are required'
      })
    }

    const [departments] = await db.query(
      `SELECT academic_department_id
       FROM academic_departments
       WHERE academic_department_id = ?
         AND institution_id = ?
         AND is_active = 1`,
      [academic_department_id, req.user.institution_id]
    )

    if (!departments.length) {
      return res.status(400).json({
        message: 'Invalid or inactive academic department'
      })
    }

    await db.query(
      `INSERT INTO academic_programs
       (institution_id, academic_department_id,
        program_name, program_code, description)
       VALUES (?, ?, ?, ?, ?)`,
      [
        req.user.institution_id,
        academic_department_id,
        program_name.trim(),
        program_code?.trim() || null,
        description?.trim() || null
      ]
    )

    res.status(201).json({
      message: 'Academic program created successfully'
    })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'This academic program already exists'
      })
    }

    console.error('Create program error:', error)
    res.status(500).json({ message: 'Failed to create program' })
  }
}

const updateProgram = async (req, res) => {
  try {
    const program_id = Number(req.params.program_id)
    const {
      academic_department_id,
      program_name,
      program_code,
      description
    } = req.body

    if (!Number.isInteger(program_id) || program_id <= 0) {
      return res.status(400).json({
        message: 'Invalid program ID'
      })
    }

    if (!academic_department_id || !program_name?.trim()) {
      return res.status(400).json({
        message: 'Department and program name are required'
      })
    }

    const [departments] = await db.query(
      `SELECT academic_department_id
       FROM academic_departments
       WHERE academic_department_id = ?
         AND institution_id = ?`,
      [academic_department_id, req.user.institution_id]
    )

    if (!departments.length) {
      return res.status(400).json({
        message: 'Invalid academic department'
      })
    }

    const [result] = await db.query(
      `UPDATE academic_programs
       SET academic_department_id = ?,
           program_name = ?,
           program_code = ?,
           description = ?
       WHERE program_id = ? AND institution_id = ?`,
      [
        academic_department_id,
        program_name.trim(),
        program_code?.trim() || null,
        description?.trim() || null,
        program_id,
        req.user.institution_id
      ]
    )

    if (!result.affectedRows) {
      return res.status(404).json({
        message: 'Academic program not found'
      })
    }

    res.json({ message: 'Program updated successfully' })
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'This academic program already exists'
      })
    }

    console.error('Update program error:', error)
    res.status(500).json({ message: 'Failed to update program' })
  }
}

const updateProgramStatus = async (req, res) => {
  try {
    const program_id = Number(req.params.program_id)
    const is_active = Number(req.body.is_active)

    if (!Number.isInteger(program_id) || program_id <= 0) {
      return res.status(400).json({
        message: 'Invalid program ID'
      })
    }

    if (![0, 1].includes(is_active)) {
      return res.status(400).json({
        message: 'is_active must be 0 or 1'
      })
    }

    const [result] = await db.query(
      `UPDATE academic_programs
       SET is_active = ?
       WHERE program_id = ? AND institution_id = ?`,
      [is_active, program_id, req.user.institution_id]
    )

    if (!result.affectedRows) {
      return res.status(404).json({
        message: 'Academic program not found'
      })
    }

    res.json({
      message: is_active
        ? 'Program activated'
        : 'Program deactivated'
    })
  } catch (error) {
    console.error('Program status error:', error)
    res.status(500).json({ message: 'Failed to update program status' })
  }
}

module.exports = {
  getAcademicData,
  createDepartment,
  updateDepartment,
  updateDepartmentStatus,
  createProgram,
  updateProgram,
  updateProgramStatus
}

