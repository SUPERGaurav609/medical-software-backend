import fs from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { User } from '../models/User.js'

function deleteLocalUpload(avatarUrl) {
  if (!avatarUrl || !avatarUrl.startsWith('/uploads/')) return
  const relativePath = avatarUrl.replace(/^\/+/, '')
  const fullPath = path.resolve(process.cwd(), relativePath)
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath)
  }
}

export async function getAdminProfile(req, res, next) {
  try {
    return res.status(200).json({
      success: true,
      user: req.user.toSafeObject(),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateAdminProfile(req, res, next) {
  try {
    const user = req.user
    const {
      fullName,
      email,
      phone,
      designation,
      department,
      location,
      twoFactorEnabled,
      removeAvatar,
    } = req.body

    if (email && email.trim().toLowerCase() !== user.email) {
      const normalizedEmail = email.trim().toLowerCase()
      const duplicate = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: user._id },
      })
      if (duplicate) {
        if (req.file) {
          fs.unlinkSync(req.file.path)
        }
        return res.status(409).json({
          success: false,
          message: 'Email address is already in use',
        })
      }
      user.email = normalizedEmail
    }

    if (fullName !== undefined && fullName.trim()) {
      user.fullName = fullName.trim()
    }
    if (phone !== undefined) user.phone = phone.trim()
    if (designation !== undefined) user.designation = designation.trim()
    if (department !== undefined) user.department = department.trim()
    if (location !== undefined) user.location = location.trim()
    if (twoFactorEnabled !== undefined) {
      user.twoFactorEnabled =
        twoFactorEnabled === true || twoFactorEnabled === 'true'
    }

    if (req.file) {
      deleteLocalUpload(user.avatarUrl)
      user.avatarUrl = `/uploads/profiles/${req.file.filename}`
    } else if (removeAvatar === 'true' || removeAvatar === true) {
      deleteLocalUpload(user.avatarUrl)
      user.avatarUrl = ''
    }

    await user.save()

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: user.toSafeObject(),
    })
  } catch (err) {
    return next(err)
  }
}

export async function changeAdminPassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required',
      })
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters',
      })
    }

    const userWithPassword = await User.findById(req.user._id).select(
      '+password',
    )
    const isMatch = await bcrypt.compare(
      String(currentPassword),
      userWithPassword.password,
    )

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect',
      })
    }

    userWithPassword.password = await bcrypt.hash(String(newPassword), 10)
    await userWithPassword.save()

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully',
    })
  } catch (err) {
    return next(err)
  }
}
