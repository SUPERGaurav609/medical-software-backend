import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { Doctor } from '../models/Doctor.js'
import { Patient } from '../models/Patient.js'
import { User } from '../models/User.js'

function deleteLocalUpload(avatarUrl) {
  if (!avatarUrl || !avatarUrl.startsWith('/uploads/')) return
  const relativePath = avatarUrl.replace(/^\/+/, '')
  const fullPath = path.resolve(process.cwd(), relativePath)
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath)
  }
}

function parsePermissions(raw) {
  if (!raw) return null
  if (typeof raw === 'object') return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return parsed && typeof parsed === 'object' ? parsed : null
    } catch {
      return null
    }
  }
  return null
}
import { recordAuditLog } from '../utils/auditLogger.js'
import {
  buildHospitalFilter,
  resolveHospitalForWrite,
} from '../utils/hospitalScope.js'

function formatUser(doc) {
  return {
    id: doc._id.toString(),
    name: doc.fullName,
    email: doc.email,
    phone: doc.phone,
    role: doc.role,
    department: doc.department,
    hospitalId: doc.hospitalId ? doc.hospitalId.toString() : '',
    hospitalName: doc.hospitalName || '',
    avatarUrl: doc.avatarUrl || '',
    permissions: doc.permissions || null,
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

export async function getUsers(req, res, next) {
  try {
    const filter = buildHospitalFilter(req)
    const docs = await User.find(filter).sort({ createdAt: -1 })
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
    const {
      name,
      email,
      phone,
      role,
      department,
      hospitalId,
      status,
      password,
      permissions,
      specialization,
      qualifications,
      fee,
      room,
      schedule,
    } = req.body
    const trimmedName = name?.trim()
    const normalizedEmail = email?.trim().toLowerCase()

    if (!trimmedName || !normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: 'Full name and email address are required',
      })
    }

    if (req.user?.hospitalId && role === 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Hospital Sub-Admins cannot create Super Admin accounts',
      })
    }

    const existing = await User.findOne({ email: normalizedEmail })
    if (existing) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path)
      }
      return res.status(409).json({
        success: false,
        message: `A user with email "${normalizedEmail}" already exists`,
      })
    }

    const hospital = await resolveHospitalForWrite(req, hospitalId)
    const rawPassword =
      password?.trim() || crypto.randomBytes(5).toString('hex')
    const hashedPassword = await bcrypt.hash(rawPassword, 10)
    const parsedPermissions = parsePermissions(permissions)
    const avatarUrl = req.file ? `/uploads/profiles/${req.file.filename}` : ''

    const created = await User.create({
      fullName: trimmedName,
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone?.trim() || '+91 98765 00000',
      role: role || 'Patient',
      designation: specialization?.trim() || role || 'Staff',
      department: department?.trim() || 'General',
      hospitalId: hospital.hospitalId,
      hospitalName: hospital.hospitalName,
      avatarUrl,
      permissions: parsedPermissions,
      status: status === 'Inactive' ? 'Inactive' : 'Active',
    })

    if (created.role === 'Doctor') {
      await Doctor.create({
        userId: created._id,
        name: created.fullName,
        email: created.email,
        phone: created.phone,
        avatarUrl: created.avatarUrl,
        department: created.department,
        hospitalId: created.hospitalId,
        hospitalName: created.hospitalName,
        specialization: specialization?.trim() || 'General Physician',
        qualifications: qualifications?.trim() || 'MBBS',
        fee: Number(fee) >= 0 ? Number(fee) : 500,
        room: room?.trim() || '101',
        schedule: schedule?.trim() || 'Mon-Sat, 10-2 PM',
        status: created.status === 'Inactive' ? 'Inactive' : 'Active',
      })
    } else if (created.role === 'Patient') {
      const uhid = `PAT-${Math.floor(2000 + Math.random() * 8000)}`
      await Patient.create({
        userId: created._id,
        uhid,
        name: created.fullName,
        email: created.email,
        avatarUrl: created.avatarUrl,
        phone: created.phone,
        status: 'Active',
      })
    }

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
    if (
      req.user?.hospitalId &&
      user.hospitalId?.toString() !== req.user.hospitalId.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: 'You can only manage users in your assigned hospital',
      })
    }

    const {
      name,
      email,
      phone,
      role,
      department,
      hospitalId,
      status,
      permissions,
      removeAvatar,
      specialization,
      qualifications,
      fee,
      room,
      schedule,
    } = req.body
    const trimmedName = name?.trim()
    const normalizedEmail = email?.trim().toLowerCase()

    if (!trimmedName || !normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: 'Full name and email address are required',
      })
    }

    if (req.user?.hospitalId && role === 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Hospital Sub-Admins cannot assign Super Admin role',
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
    if (hospitalId !== undefined) {
      const hospital = await resolveHospitalForWrite(req, hospitalId)
      user.hospitalId = hospital.hospitalId
      user.hospitalName = hospital.hospitalName
    }
    if (status === 'Active' || status === 'Inactive' || status === 'Locked') {
      user.status = status
    }
    if (permissions !== undefined) {
      user.permissions = parsePermissions(permissions)
    }
    if (req.file) {
      deleteLocalUpload(user.avatarUrl)
      user.avatarUrl = `/uploads/profiles/${req.file.filename}`
    } else if (removeAvatar === 'true' || removeAvatar === true) {
      deleteLocalUpload(user.avatarUrl)
      user.avatarUrl = ''
    }

    await user.save()

    if (user.role === 'Doctor') {
      await Doctor.findOneAndUpdate(
        { userId: user._id },
        {
          userId: user._id,
          name: user.fullName,
          email: user.email,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          department: user.department,
          hospitalId: user.hospitalId,
          hospitalName: user.hospitalName,
          ...(specialization !== undefined
            ? { specialization: specialization.trim() || 'General Physician' }
            : {}),
          ...(qualifications !== undefined
            ? { qualifications: qualifications.trim() || 'MBBS' }
            : {}),
          ...(fee !== undefined ? { fee: Number(fee) >= 0 ? Number(fee) : 500 } : {}),
          ...(room !== undefined ? { room: room.trim() || '101' } : {}),
          ...(schedule !== undefined
            ? { schedule: schedule.trim() || 'Mon-Sat, 10-2 PM' }
            : {}),
          status: user.status === 'Inactive' ? 'Inactive' : 'Active',
        },
        { upsert: true },
      )
    } else if (user.role === 'Patient') {
      await Patient.findOneAndUpdate(
        { userId: user._id },
        {
          name: user.fullName,
          email: user.email,
          avatarUrl: user.avatarUrl,
          phone: user.phone,
        },
      )
    }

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

    if (user.role === 'Doctor') {
      await Doctor.findOneAndUpdate(
        { userId: user._id },
        {
          userId: user._id,
          name: user.fullName,
          email: user.email,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          department: user.department,
          hospitalId: user.hospitalId,
          hospitalName: user.hospitalName,
          ...(specialization !== undefined
            ? { specialization: specialization.trim() || 'General Physician' }
            : {}),
          ...(qualifications !== undefined
            ? { qualifications: qualifications.trim() || 'MBBS' }
            : {}),
          ...(fee !== undefined ? { fee: Number(fee) >= 0 ? Number(fee) : 500 } : {}),
          ...(room !== undefined ? { room: room.trim() || '101' } : {}),
          ...(schedule !== undefined
            ? { schedule: schedule.trim() || 'Mon-Sat, 10-2 PM' }
            : {}),
          status: user.status === 'Inactive' ? 'Inactive' : 'Active',
        },
        { upsert: true },
      )
    } else if (user.role === 'Patient') {
      await Patient.findOneAndUpdate(
        { userId: user._id },
        {
          name: user.fullName,
          email: user.email,
          avatarUrl: user.avatarUrl,
          phone: user.phone,
        },
      )
    }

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

    deleteLocalUpload(deleted.avatarUrl)
    await Doctor.findOneAndDelete({ userId: deleted._id })
    await Patient.findOneAndDelete({ userId: deleted._id })

    return res.status(200).json({
      success: true,
      message: 'User deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
