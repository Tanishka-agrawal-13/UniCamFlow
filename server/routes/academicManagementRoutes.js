const express = require('express')

const {
  getAcademicData,
  createDepartment,
  updateDepartment,
  updateDepartmentStatus,
  createProgram,
  updateProgram,
  updateProgramStatus
} = require('../controllers/academicManagementController')

const authMiddleware = require('../middleware/authMiddleware')
const adminMiddleware = require('../middleware/adminMiddleware')

const router = express.Router()

router.use(authMiddleware, adminMiddleware)

router.get('/', getAcademicData)

router.post('/departments', createDepartment)
router.put('/departments/:department_id', updateDepartment)
router.patch('/departments/:department_id/status', updateDepartmentStatus)

router.post('/programs', createProgram)
router.put('/programs/:program_id', updateProgram)
router.patch('/programs/:program_id/status', updateProgramStatus)

module.exports = router