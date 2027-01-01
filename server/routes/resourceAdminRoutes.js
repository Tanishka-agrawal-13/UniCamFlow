const express = require('express')

const {
  getAllResources,
  getResourceDetails,
  getBlocks,
  createResource,
  updateResource,
  updateResourceStatus,
  deleteResource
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

router.get(
  '/:resource_id',
  getResourceDetails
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

router.delete(
  '/:resource_id',
  deleteResource
)

module.exports = router