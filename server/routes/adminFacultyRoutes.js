
const express = require('express')

const {
  getFaculty,
  createFaculty,
  updateFaculty,
  updateFacultyStatus
} = require('../controllers/adminFacultyController')

const authMiddleware = require('../middleware/authMiddleware')
const adminMiddleware = require('../middleware/adminMiddleware')

const router = express.Router()

router.use(authMiddleware, adminMiddleware)

router.get('/', getFaculty)
router.post('/', createFaculty)
router.put('/:user_id', updateFaculty)
router.patch('/:user_id/status', updateFacultyStatus)

module.exports = router
