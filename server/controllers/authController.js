const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const db = require('../config/db')

const register = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      student_id,
      institution_id,
      department_id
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
       (institution_id, student_id, name, email, password_hash, role, department_id)
       VALUES (?, ?, ?, ?, ?, 'student', ?)`,
      [
        institution_id,
        student_id || null,
        name,
        email,
        passwordHash,
        department_id || null
      ]
    )

    res.status(201).json({
      message: 'Registration successful',
      user_id: result.insertId
    })

  } catch (error) {
    console.error(error)

    res.status(500).json({
      message: 'Registration failed',
      error: error.message
    })
  }
}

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
        user_id,
        institution_id,
        student_id,
        name,
        email,
        password_hash,
        role,
        department_id
       FROM users
       WHERE email = ?`,
      [email]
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
    
    const token = jwt.sign(
  {
    user_id: user.user_id,
    institution_id: user.institution_id,
    role: user.role
  },
  process.env.JWT_SECRET,
  {
    expiresIn: '1d'
  }
)
   res.json({
  message: 'Login successful',
  token,
  user: {
    user_id: user.user_id,
    institution_id: user.institution_id,
    student_id: user.student_id,
    name: user.name,
    email: user.email,
    role: user.role,
    department_id: user.department_id
  }
})

  } catch (error) {
    console.error(error)

    res.status(500).json({
      message: 'Login failed',
      error: error.message
    })
  }
}

module.exports = {
  register,
  login
}