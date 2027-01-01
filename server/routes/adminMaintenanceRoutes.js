const express = require('express')

const {
  getAdminMaintenanceTickets,
  getMaintenanceStaff,
  updateAdminMaintenanceTicket
} = require('../controllers/adminMaintenanceController')

const authMiddleware = require('../middleware/authMiddleware')
const adminMiddleware = require('../middleware/adminMiddleware')

const router = express.Router()

router.use(authMiddleware, adminMiddleware)

router.get('/staff', getMaintenanceStaff)
router.get('/', getAdminMaintenanceTickets)
router.patch('/:ticket_id', updateAdminMaintenanceTicket)

module.exports = router