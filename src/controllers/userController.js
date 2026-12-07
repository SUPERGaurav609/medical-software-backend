import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import { User } from '../models/User.js'
import { recordAuditLog } from '../utils/auditLogger.js'

function formatUser(doc) {
  return {
    id: doc._id.toString(),
    name: doc.fullName,
    email: doc.email,
    phone: doc.phone,
    role: doc.role,
    department: doc.department,
    lastLogin: doc.lastLogin
      ? new Date(doc.lastLogin).toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        })
      : 'Never',
    status: doc.status,
  }
}

export async function getUsers(_req, res, next) {
  try {
    const docs = await User.find().sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      users: docs.map(formatUser),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createUser(req, res, next) {
  try {
    const { name, email, phone, role, department, status, password } = req.body
    const trimmedName = name?.trim()
    const normalizedEmail = email?.trim().toLowerCase()

    if (!trimmedName || !normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: 'Full name and email address are required',
      })
    }

    const existing = await User.findOne({ email: normalizedEmail })
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `A user with email "${normalizedEmail}" already exists`,
      })
    }

    const rawPassword =
      password?.trim() || crypto.randomBytes(5).toString('hex')
    const hashedPassword = await bcrypt.hash(rawPassword, 10)

    const created = await User.create({
      fullName: trimmedName,
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone?.trim() || '+91 98765 00000',
      role: role || 'Patient',
      department: department?.trim() || 'General',
      status: status === 'Inactive' ? 'Inactive' : 'Active',
    })

    await recordAuditLog({
      eventType: 'USER_CREATED',
      actor: req.user.fullName,
      role: req.user.role,
      action: `Created ${created.role} account (${created.email})`,
      module: 'All Users',
      ipAddress: req.ip,
      severity: 'Info',
      details: `Provisioned user ${created.fullName} with role ${created.role}`,
    })

    return res.status(201).json({
      success: true,
      message: 'User created successfully',
      user: formatUser(created),
      generatedPassword: password?.trim() ? undefined : rawPassword,
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateUser(req, res, next) {
  try {
    const user = await User.findById(req.params.id)
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      })
    }

    const { name, email, phone, role, department, status } = req.body
    const trimmedName = name?.trim()
    const normalizedEmail = email?.trim().toLowerCase()

    if (!trimmedName || !normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: 'Full name and email address are required',
      })
    }

    if (normalizedEmail !== user.email) {
      const duplicate = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: req.params.id },
      })
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `A user with email "${normalizedEmail}" already exists`,
        })
      }
      user.email = normalizedEmail
    }

    user.fullName = trimmedName
    user.phone = phone?.trim() || '+91 98765 00000'
    if (role) user.role = role
    user.department = department?.trim() || 'General'
    if (status === 'Active' || status === 'Inactive' || status === 'Locked') {
      user.status = status
    }

    await user.save()

    return res.status(200).json({
      success: true,
      message: 'User updated successfully',
      user: formatUser(user),
    })
  } catch (err) {
    return next(err)
  }
}

export async function toggleUserStatus(req, res, next) {
  try {
    const user = await User.findById(req.params.id)
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      })
    }

    if (user._id.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own active admin session',
      })
    }

    user.status = user.status === 'Active' ? 'Inactive' : 'Active'
    await user.save()

    return res.status(200).json({
      success: true,
      message: `User marked as ${user.status}`,
      user: formatUser(user),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteUser(req, res, next) {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own active admin account',
      })
    }

    const deleted = await User.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'User deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
