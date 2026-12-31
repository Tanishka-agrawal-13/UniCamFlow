
const express = require('express')

const {
  getMyPrograms,
  getStudents,
  createStudent,
  updateStudent,
  updateStudentStatus
} = require('../controllers/facultyStudentController')

const authMiddleware = require('../middleware/authMiddleware')

const router = express.Router()

router.use(authMiddleware, (req, res, next) => {
  if (req.user.role !== 'staff') {
    return res.status(403).json({ message: 'Faculty access only' })
  }
  next()
})

router.get('/programs', getMyPrograms)
router.get('/students', getStudents)
router.post('/students', createStudent)
router.put('/students/:user_id', updateStudent)
router.patch('/students/:user_id/status', updateStudentStatus)

module.exports = router
