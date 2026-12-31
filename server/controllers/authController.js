
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const db = require('../config/db')
const crypto = require('crypto')
const nodemailer = require('nodemailer')

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD
  }
})

// REGISTER
const register = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      student_id,
      institution_id,
      department_id,
      program_id
    } = req.body

    if (!name || !email || !password || !institution_id) {
      return res.status(400).json({
        message: 'Name, email, password and institution are required'
      })
    }

    const [existingUser] = await db.query(
      'SELECT user_id FROM users WHERE email = ?',
      [email]
    )

    if (existingUser.length > 0) {
      return res.status(409).json({
        message: 'Email already registered'
      })
    }

    const passwordHash = await bcrypt.hash(password, 10)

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
         program_id
       )
       VALUES (?, ?, ?, ?, ?, 'student', ?, ?)`,
      [
        institution_id,
        student_id || null,
        name,
        email,
        passwordHash,
        department_id || null,
        program_id || null
      ]
    )

    res.status(201).json({
      message: 'Registration successful',
      user_id: result.insertId
    })

  } catch (error) {
    console.error('Registration error:', error)

    res.status(500).json({
      message: 'Registration failed'
    })
  }
}

// LOGIN
const login = async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required'
      })
    }

    const [users] = await db.query(
      `SELECT
        u.user_id,
        u.institution_id,
        i.institution_name,
        u.student_id,
        u.name,
        u.email,
        u.password_hash,
        u.role,
        u.department_id,
        u.program_id,
        ap.program_name,
        ap.program_code,
        ad.academic_department_id,
        ad.department_name AS academic_department_name,
        (
          SELECT COUNT(*)
          FROM faculty_programs fp
          WHERE fp.faculty_id = u.user_id
        ) AS assigned_program_count
       FROM users u
       LEFT JOIN institutions i
         ON u.institution_id = i.institution_id
       LEFT JOIN academic_programs ap
         ON u.program_id = ap.program_id
       LEFT JOIN academic_departments ad
         ON ap.academic_department_id = ad.academic_department_id
       WHERE u.email = ?`,
      [email.trim().toLowerCase()]
    )

    if (users.length === 0) {
      return res.status(401).json({
        message: 'Invalid email or password'
      })
    }

    const user = users[0]

    const passwordMatch = await bcrypt.compare(
      password,
      user.password_hash
    )

    if (!passwordMatch) {
      return res.status(401).json({
        message: 'Invalid email or password'
      })
    }

    let programs = []

    if (
      user.role === 'staff' &&
      Number(user.assigned_program_count) > 0
    ) {
      const [assignedPrograms] = await db.query(
        `SELECT
          ap.program_id,
          ap.program_name,
          ap.program_code,
          ad.academic_department_id,
          ad.department_name,
          ad.department_name AS academic_department_name
         FROM faculty_programs fp
         JOIN academic_programs ap
           ON fp.program_id = ap.program_id
         JOIN academic_departments ad
           ON ap.academic_department_id = ad.academic_department_id
         WHERE fp.faculty_id = ?
         AND ap.is_active = 1
         ORDER BY ap.program_name`,
        [user.user_id]
      )

      programs = assignedPrograms
    }

    const isFaculty =
      user.role === 'staff' &&
      Number(user.assigned_program_count) > 0

    const token = jwt.sign(
      {
        user_id: user.user_id,
        institution_id: user.institution_id,
        role: user.role
      },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    )

    return res.json({
      message: 'Login successful',
      token,
      user: {
        user_id: user.user_id,
        institution_id: user.institution_id,
        institution_name: user.institution_name,
        student_id: user.student_id,
        name: user.name,
        email: user.email,
        role: user.role,
        department_id: user.department_id,

        // Academic details
        program_id: user.program_id,
        program_name: user.program_name,
        program_code: user.program_code,
        academic_department_id: user.academic_department_id,
        academic_department_name: user.academic_department_name,

        is_faculty: isFaculty,
        academic_programs: programs
      }
    })

  } catch (error) {
    console.error('Login error:', error)

    return res.status(500).json({
      message: 'Login failed'
    })
  }
}

// FORGOT PASSWORD
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body

    if (!email) {
      return res.status(400).json({
        message: 'Email is required'
      })
    }

    const [users] = await db.query(
      'SELECT user_id, name, email FROM users WHERE email = ?',
      [email.trim().toLowerCase()]
    )

    if (users.length === 0) {
      return res.json({
        message: 'If an account exists, a reset link will be sent to its email.'
      })
    }

    const user = users[0]
    const resetToken = crypto.randomBytes(32).toString('hex')

    const tokenHash = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex')

    await db.query(
      `UPDATE password_resets
       SET used_at = NOW()
       WHERE user_id = ? AND used_at IS NULL`,
      [user.user_id]
    )

    await db.query(
      `INSERT INTO password_resets
       (user_id, token_hash, expires_at)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))`,
      [user.user_id, tokenHash]
    )

    const resetLink =
      `${process.env.CLIENT_URL}/reset-password/${resetToken}`

    try {
      await transporter.sendMail({
        from: `"UniCamFlow" <${process.env.EMAIL_USER}>`,
        to: user.email,
        subject: 'Reset Your UniCamFlow Password',
        text: `Hello ${user.name},

Reset your password using this link:
${resetLink}

This link expires in 15 minutes.`,
        html: `
          <h2>Password Reset Request</h2>
          <p>Hello ${user.name},</p>
          <p>Click below to reset your password:</p>
          <a href="${resetLink}">Reset My Password</a>
          <p>This link expires in 15 minutes.</p>
          <p>If you did not request this, ignore this email.</p>
        `
      })
    } catch (emailError) {
      await db.query(
        `UPDATE password_resets
         SET used_at = NOW()
         WHERE token_hash = ?`,
        [tokenHash]
      )

      throw emailError
    }

    return res.json({
      message: 'If an account exists, a reset link will be sent to its email.'
    })

  } catch (error) {
    console.error('Forgot password error:', error.message)

    return res.status(500).json({
      message: 'Unable to process password reset request'
    })
  }
}

// RESET PASSWORD
const resetPassword = async (req, res) => {
  try {
    const { token } = req.params
    const { password } = req.body

    if (!token || !password || password.length < 8) {
      return res.status(400).json({
        message: 'Valid token and password of at least 8 characters are required'
      })
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex')

    const [resets] = await db.query(
      `SELECT reset_id, user_id
       FROM password_resets
       WHERE token_hash = ?
       AND used_at IS NULL
       AND expires_at > NOW()`,
      [tokenHash]
    )

    if (resets.length === 0) {
      return res.status(400).json({
        message: 'Reset link is invalid or expired'
      })
    }

    const reset = resets[0]
    const passwordHash = await bcrypt.hash(password, 10)

    await db.query(
      'UPDATE users SET password_hash = ? WHERE user_id = ?',
      [passwordHash, reset.user_id]
    )

    await db.query(
      `UPDATE password_resets
       SET used_at = NOW()
       WHERE user_id = ? AND used_at IS NULL`,
      [reset.user_id]
    )

    return res.json({
      message: 'Password reset successful. Please log in with your new password.'
    })

  } catch (error) {
    console.error('Reset password error:', error.message)

    return res.status(500).json({
      message: 'Unable to reset password'
    })
  }
}

module.exports = {
  register,
  login,
  forgotPassword,
  resetPassword
}
