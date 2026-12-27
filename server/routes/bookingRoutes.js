const express = require('express')

const {
  getBookableResources,
  createBooking,
  getMyBookings,
  cancelBooking
} = require('../controllers/bookingController')

const authMiddleware = require('../middleware/authMiddleware')

const router = express.Router()

router.get(
  '/resources',
  authMiddleware,
  getBookableResources
)

router.post(
  '/',
  authMiddleware,
  createBooking
)

router.get(
  '/my',
  authMiddleware,
  getMyBookings
)

router.put(
  '/:booking_id/cancel',
  authMiddleware,
  cancelBooking
)

module.exports = router