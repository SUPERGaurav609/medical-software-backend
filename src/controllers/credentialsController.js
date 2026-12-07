import bcrypt from 'bcryptjs'
import { User } from '../models/User.js'

function formatCredential(doc) {
  let displayStatus = doc.status
  if (doc.status !== 'Locked' && doc.requirePasswordReset) {
    displayStatus = 'Pending Reset'
  }

  return {
    id: doc._id.toString(),
    staffName: doc.fullName,
    username: doc.email,
    role: doc.role,
    department: doc.department,
    passwordUpdated: doc.passwordUpdatedAt
      ? new Date(doc.passwordUpdatedAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      : 'Recently',
    twoFactorEnabled: Boolean(doc.twoFactorEnabled),
    status: displayStatus,
  }
}

export async function getStaffCredentials(_req, res, next) {
  try {
    const docs = await User.find({
      role: { $ne: 'Patient' },
    }).sort({ createdAt: -1 })

    return res.status(200).json({
      success: true,
      credentials: docs.map(formatCredential),
    })
  } catch (err) {
    return next(err)
  }
}

export async function resetStaffPassword(req, res, next) {
  try {
    const { tempPassword, requireReset } = req.body
    if (!tempPassword || String(tempPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Temporary password must be at least 6 characters',
      })
    }

    const user = await User.findById(req.params.id)
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Staff user not found',
      })
    }

    user.password = await bcrypt.hash(String(tempPassword), 10)
    user.passwordUpdatedAt = new Date()
    user.requirePasswordReset = Boolean(requireReset)
    if (user.status === 'Locked') {
      user.status = 'Active'
    }

    await user.save()

    return res.status(200).json({
      success: true,
      message: `Password reset issued for ${user.fullName}`,
      credential: formatCredential(user),
    })
  } catch (err) {
    return next(err)
  }
}

export async function toggleStaffTwoFactor(req, res, next) {
  try {
    const user = await User.findById(req.params.id)
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Staff user not found',
      })
    }

    user.twoFactorEnabled = !user.twoFactorEnabled
    await user.save()

    return res.status(200).json({
      success: true,
      credential: formatCredential(user),
    })
  } catch (err) {
    return next(err)
  }
}

export async function toggleStaffLock(req, res, next) {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot lock your own active admin account',
      })
    }

    const user = await User.findById(req.params.id)
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Staff user not found',
      })
    }

    user.status = user.status === 'Locked' ? 'Active' : 'Locked'
    await user.save()

    return res.status(200).json({
      success: true,
      credential: formatCredential(user),
    })
  } catch (err) {
    return next(err)
  }
}
