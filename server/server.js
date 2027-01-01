const express = require('express')
const cors = require('cors')
require('dotenv').config()

const authMiddleware = require('./middleware/authMiddleware')
const db = require('./config/db')
const path = require('path')

const authRoutes = require('./routes/authRoutes')
const serviceRequestRoutes = require('./routes/serviceRequestRoutes')
const bookingRoutes = require('./routes/bookingRoutes')
const resourceAdminRoutes = require('./routes/resourceAdminRoutes')
const profileRoutes = require('./routes/profileRoutes')
const maintenanceRoutes = require('./routes/maintenanceRoutes')
const notificationRoutes = require('./routes/notificationRoutes')

const adminDashboardRoutes = require('./routes/adminDashboardRoutes')
const adminStudentRoutes = require('./routes/adminStudentRoutes')
const adminServiceRequestRoutes = require('./routes/adminServiceRequestRoutes')
const adminMaintenanceRoutes = require('./routes/adminMaintenanceRoutes')
const adminFacultyRoutes = require('./routes/adminFacultyRoutes')

const staffRoutes = require('./routes/staffRoutes')
const academicManagementRoutes = require('./routes/academicManagementRoutes')
const facultyStudentRoutes = require('./routes/facultyStudentRoutes')

const app = express()

app.use(cors())
app.use(express.json())

app.use(
  '/uploads',
  express.static(path.join(__dirname, 'uploads'))
)

app.use('/api/auth', authRoutes)
app.use('/api/service-requests', serviceRequestRoutes)
app.use('/api/bookings', bookingRoutes)
app.use('/api/admin/resources', resourceAdminRoutes)
app.use('/api/profile', profileRoutes)
app.use('/api/maintenance', maintenanceRoutes)
app.use('/api/notifications', notificationRoutes)

app.use('/api/admin/dashboard', adminDashboardRoutes)
app.use('/api/admin/students', adminStudentRoutes)
app.use('/api/admin/service-requests', adminServiceRequestRoutes)
app.use('/api/admin/maintenance', adminMaintenanceRoutes)
app.use('/api/admin/faculty', adminFacultyRoutes)

app.use('/api/staff', staffRoutes)
app.use('/api/admin/academics', academicManagementRoutes)
app.use('/api/faculty', facultyStudentRoutes)

app.get('/', (req, res) => {
  res.json({
    message: 'UniCamFlow backend is running'
  })
})

app.get('/test-db', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT 1 AS connected')

    res.json({
      message: 'Database connected successfully',
      result: rows
    })
  } catch (error) {
    console.error(error)

    res.status(500).json({
      message: 'Database connection failed',
      error: error.message
    })
  }
})

app.get('/api/auth/me', authMiddleware, async (req, res) => {
  try {
    const [users] = await db.query(
      `SELECT
        u.user_id,
        u.institution_id,
        i.institution_name,
        u.student_id,
        u.name,
        u.email,
        u.role,
        u.department_id,
        u.program_id,
        ap.program_name,
        ap.program_code,
        ad.academic_department_id,
        ad.department_name AS academic_department_name
       FROM users u
       LEFT JOIN institutions i
         ON u.institution_id = i.institution_id
       LEFT JOIN academic_programs ap
         ON u.program_id = ap.program_id
       LEFT JOIN academic_departments ad
         ON ap.academic_department_id = ad.academic_department_id
       WHERE u.user_id = ?`,
      [req.user.user_id]
    )

    if (users.length === 0) {
      return res.status(404).json({
        message: 'User not found'
      })
    }

    res.json({
      message: 'Authenticated user',
      user: users[0]
    })

  } catch (error) {
    console.error(error)

    res.status(500).json({
      message: 'Failed to fetch user'
    })
  }
})

const PORT = process.env.PORT || 5000

app.listen(PORT, () => {
  console.log(`UniCamFlow server running on port ${PORT}`)
})