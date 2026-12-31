const express = require('express')
const { getAdminDashboardStats } = require('../controllers/adminDashboardController')
const authMiddleware = require('../middleware/authMiddleware')
const adminMiddleware = require('../middleware/adminMiddleware')

const router = express.Router()

router.use(authMiddleware, adminMiddleware)

router.get('/stats', getAdminDashboardStats)

module.exports = router