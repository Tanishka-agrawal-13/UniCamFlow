const express = require('express')

const {
  getStaffOverview,
  updateDepartmentServiceRequest,
  updateAssignedMaintenanceTicket
} = require('../controllers/staffController')

const authMiddleware = require('../middleware/authMiddleware')
const staffMiddleware = require('../middleware/staffMiddleware')

const router = express.Router()

router.use(authMiddleware, staffMiddleware)

router.get('/overview', getStaffOverview)

router.patch(
  '/service-requests/:request_id',
  updateDepartmentServiceRequest
)

router.patch(
  '/maintenance/:ticket_id',
  updateAssignedMaintenanceTicket
)

module.exports = router