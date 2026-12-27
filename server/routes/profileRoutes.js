const express = require('express')

const {
  getMyProfile,
  updateMyProfile,
  uploadProfileImage,
  removeProfileImage
} = require('../controllers/profileController')

const authMiddleware = require('../middleware/authMiddleware')
const uploadProfile = require('../middleware/uploadProfile')

const router = express.Router()

router.get(
  '/',
  authMiddleware,
  getMyProfile
)

router.put(
  '/',
  authMiddleware,
  updateMyProfile
)

router.post(
  '/image',
  authMiddleware,
  uploadProfile.single('profile_image'),
  uploadProfileImage
)

router.delete(
  '/image',
  authMiddleware,
  removeProfileImage
)

module.exports = router