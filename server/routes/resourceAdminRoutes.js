const express = require('express')

const {
  getAllResources,
  getBlocks,
  createResource,
  updateResource,
  updateResourceStatus
} = require('../controllers/resourceAdminController')

const authMiddleware = require('../middleware/authMiddleware')
const adminMiddleware = require('../middleware/adminMiddleware')

const router = express.Router()

router.use(authMiddleware)
router.use(adminMiddleware)

router.get(
  '/',
  getAllResources
)

router.get(
  '/blocks',
  getBlocks
)

router.post(
  '/',
  createResource
)

router.put(
  '/:resource_id',
  updateResource
)

router.patch(
  '/:resource_id/status',
  updateResourceStatus
)

module.exports = router