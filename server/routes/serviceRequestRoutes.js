const express = require('express')

const {
  createServiceRequest,
  getMyServiceRequests,
  getDepartments,
  getCategories
} = require('../controllers/serviceRequestController')

const authMiddleware = require('../middleware/authMiddleware')

const router = express.Router()

router.post('/', authMiddleware, createServiceRequest)

router.get('/my', authMiddleware, getMyServiceRequests)

router.get('/departments', authMiddleware, getDepartments)

router.get('/categories', authMiddleware, getCategories)

module.exports = router