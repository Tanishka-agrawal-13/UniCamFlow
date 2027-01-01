const express = require('express')

const {
  getStudents,
  createStudent,
  updateStudent,
  updateStudentStatus
} = require('../controllers/adminStudentController')

const authMiddleware = require('../middleware/authMiddleware')
const adminMiddleware = require('../middleware/adminMiddleware')

const router = express.Router()

router.use(authMiddleware, adminMiddleware)

router.get('/', getStudents)
router.post('/', createStudent)
router.put('/:user_id', updateStudent)
router.patch('/:user_id/status', updateStudentStatus)

module.exports = router