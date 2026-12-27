const multer = require('multer')
const path = require('path')
const fs = require('fs')

const uploadDirectory = path.join(
  __dirname,
  '..',
  'uploads',
  'profile'
)

if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, {
    recursive: true
  })
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory)
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase()

    const filename = `user-${req.user.user_id}-${Date.now()}${extension}`

    cb(null, filename)
  }
})

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ]

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true)
  } else {
    cb(
      new Error('Only JPG, PNG and WebP images are allowed')
    )
  }
}

const uploadProfile = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024
  }
})

module.exports = uploadProfile