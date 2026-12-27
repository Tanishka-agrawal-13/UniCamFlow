const express = require('express')

const {
  createMaintenanceTicket,
  getMaintenanceResources,
  getMyMaintenanceTickets,
  getMaintenanceTicketById
} = require('../controllers/maintenanceController')

const authMiddleware = require('../middleware/authMiddleware')

const router = express.Router()


// Get resources that students can report issues against
router.get(
  '/resources',
  authMiddleware,
  getMaintenanceResources
)


// Create maintenance ticket
router.post(
  '/',
  authMiddleware,
  createMaintenanceTicket
)


// Get logged-in user's maintenance tickets
router.get(
  '/my',
  authMiddleware,
  getMyMaintenanceTickets
)


// Get one of the logged-in user's tickets
router.get(
  '/:ticketId',
  authMiddleware,
  getMaintenanceTicketById
)


module.exports = router