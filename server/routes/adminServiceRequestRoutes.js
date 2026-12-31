const express = require('express')

const {
  getAdminServiceRequests,
  getAdminServiceRequestById,
  updateAdminServiceRequest
} = require('../controllers/adminServiceRequestController')

const authMiddleware = require('../middleware/authMiddleware')
const adminMiddleware = require('../middleware/adminMiddleware')

const router = express.Router()

router.use(authMiddleware, adminMiddleware)

router.get('/', getAdminServiceRequests)
router.get('/:request_id', getAdminServiceRequestById)
router.patch('/:request_id', updateAdminServiceRequest)

module.exports = router