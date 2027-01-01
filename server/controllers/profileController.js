
const db = require('../config/db')
const fs = require('fs')
const path = require('path')

// GET MY PROFILE
const getMyProfile = async (req, res) => {
  try {
    const user_id = req.user.user_id

    const [users] = await db.query(
      `SELECT
        u.user_id,
        u.institution_id,
        i.institution_name,
        u.name,
        u.email,
        u.student_id,
        u.role,
        u.profile_image,
        u.created_at,
        u.program_id,
        ap.program_name,
        ap.program_code,
        ad.academic_department_id,
        ad.department_name AS academic_department_name,
        d.department_name AS service_department_name
       FROM users u
       LEFT JOIN institutions i
         ON u.institution_id = i.institution_id
       LEFT JOIN academic_programs ap
         ON u.program_id = ap.program_id
       LEFT JOIN academic_departments ad
         ON ap.academic_department_id = ad.academic_department_id
       LEFT JOIN departments d
         ON u.department_id = d.department_id
       WHERE u.user_id = ?`,
      [user_id]
    )

    if (users.length === 0) {
      return res.status(404).json({
        message: 'User profile not found'
      })
    }

    res.json({
      profile: users[0]
    })
  } catch (error) {
    console.error('Get profile error:', error)

    res.status(500).json({
      message: 'Failed to fetch profile'
    })
  }
}

// UPDATE MY PROFILE
const updateMyProfile = async (req, res) => {
  try {
    const user_id = req.user.user_id
    const { name } = req.body

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: 'Name is required'
      })
    }

    await db.query(
      `UPDATE users
       SET name = ?
       WHERE user_id = ?`,
      [name.trim(), user_id]
    )

    res.json({
      message: 'Profile updated successfully'
    })
  } catch (error) {
    console.error('Update profile error:', error)

    res.status(500).json({
      message: 'Failed to update profile'
    })
  }
}

// UPLOAD PROFILE IMAGE
const uploadProfileImage = async (req, res) => {
  try {
    const user_id = req.user.user_id

    if (!req.file) {
      return res.status(400).json({
        message: 'Please select an image'
      })
    }

    const [users] = await db.query(
      `SELECT profile_image
       FROM users
       WHERE user_id = ?`,
      [user_id]
    )

    if (users.length === 0) {
      return res.status(404).json({
        message: 'User not found'
      })
    }

    const oldImage = users[0].profile_image

    await db.query(
      `UPDATE users
       SET profile_image = ?
       WHERE user_id = ?`,
      [req.file.filename, user_id]
    )

    if (oldImage) {
      const oldImagePath = path.join(
        __dirname,
        '..',
        'uploads',
        'profile',
        oldImage
      )

      if (fs.existsSync(oldImagePath)) {
        fs.unlinkSync(oldImagePath)
      }
    }

    res.json({
      message: 'Profile picture updated successfully',
      profile_image: req.file.filename
    })
  } catch (error) {
    console.error('Upload profile image error:', error)

    if (req.file) {
      const newImagePath = path.join(
        __dirname,
        '..',
        'uploads',
        'profile',
        req.file.filename
      )

      if (fs.existsSync(newImagePath)) {
        fs.unlinkSync(newImagePath)
      }
    }

    res.status(500).json({
      message: 'Failed to upload profile picture'
    })
  }
}

// REMOVE PROFILE IMAGE
const removeProfileImage = async (req, res) => {
  try {
    const user_id = req.user.user_id

    const [users] = await db.query(
      `SELECT profile_image
       FROM users
       WHERE user_id = ?`,
      [user_id]
    )

    if (users.length === 0) {
      return res.status(404).json({
        message: 'User not found'
      })
    }

    const oldImage = users[0].profile_image

    await db.query(
      `UPDATE users
       SET profile_image = NULL
       WHERE user_id = ?`,
      [user_id]
    )

    if (oldImage) {
      const oldImagePath = path.join(
        __dirname,
        '..',
        'uploads',
        'profile',
        oldImage
      )

      if (fs.existsSync(oldImagePath)) {
        fs.unlinkSync(oldImagePath)
      }
    }

    res.json({
      message: 'Profile picture removed successfully'
    })
  } catch (error) {
    console.error('Remove profile image error:', error)

    res.status(500).json({
      message: 'Failed to remove profile picture'
    })
  }
}

module.exports = {
  getMyProfile,
  updateMyProfile,
  uploadProfileImage,
  removeProfileImage
}
