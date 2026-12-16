import bcrypt from 'bcryptjs'
import fs from 'fs'
import path from 'path'
import { APP_ROLE_DEFAULT_PERMISSIONS } from '../middlewares/authMiddleware.js'
import { Patient } from '../models/Patient.js'
import { Role } from '../models/Role.js'
import { User } from '../models/User.js'
import { recordAuditLog } from '../utils/auditLogger.js'
import { signToken } from '../utils/jwt.js'

export async function createAdmin(req, res, next) {
  try {
    const {
      fullName,
      email,
      password,
      phone,
      designation,
      department,
      location,
    } = req.body

    if (!fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'fullName, email, and password are required',
      })
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters',
      })
    }

    const normalizedEmail = String(email).trim().toLowerCase()
    const existing = await User.findOne({ email: normalizedEmail })
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      })
    }

    const hashedPassword = await bcrypt.hash(String(password), 10)
    const admin = await User.create({
      fullName: String(fullName).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone?.trim() || '+91 98765 00001',
      role: 'Admin',
      designation: designation?.trim() || 'Super Administrator',
      department: department?.trim() || 'Administration',
      location: location?.trim() || 'Bhuj, Gujarat, India',
      status: 'Active',
    })

    await recordAuditLog({
      eventType: 'USER_CREATED',
      actor: admin.fullName,
      role: admin.role,
      action: `Created admin account (${admin.email})`,
      module: 'Authentication',
      ipAddress: req.ip,
      severity: 'Info',
      details: `Provisioned Admin user ${admin.fullName}`,
    })

    const token = signToken(admin)
    return res.status(201).json({
      success: true,
      message: 'Admin account created successfully',
      token,
      user: admin.toSafeObject(),
    })
  } catch (err) {
    return next(err)
  }
}

export async function login(req, res, next) {
  try {
    const { email, identifier, password, role } = req.body
    const rawIdentifier = String(identifier ?? email ?? '').trim()

    if (!rawIdentifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email or mobile number and password are required',
      })
    }

    const normalizedIdentifier = rawIdentifier.toLowerCase()
    const digitsOnly = rawIdentifier.replace(/\D/g, '')

    let user = null
    if (normalizedIdentifier.includes('@')) {
      user = await User.findOne({ email: normalizedIdentifier }).select(
        '+password',
      )
    } else if (digitsOnly.length >= 7) {
      const lastTen = digitsOnly.slice(-10)
      const candidates = await User.find({
        $or: [
          { email: normalizedIdentifier },
          { phone: rawIdentifier },
          { phone: { $regex: lastTen } },
        ],
      }).select('+password')
      user =
        candidates.find(
          (u) =>
            u.email === normalizedIdentifier ||
            u.phone?.replace(/\D/g, '').endsWith(lastTen),
        ) || null
    } else {
      user = await User.findOne({ email: normalizedIdentifier }).select(
        '+password',
      )
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      })
    }

    if (role) {
      const requestedRole = String(role).trim().toLowerCase()
      const userRole = String(user.role || '').trim().toLowerCase()
      const roleMatches =
        requestedRole === 'lab'
          ? userRole === 'lab' || userRole === 'lab technician'
          : requestedRole === 'reception'
            ? userRole === 'reception' || userRole === 'receptionist'
            : userRole === requestedRole

      if (!roleMatches) {
        return res.status(403).json({
          success: false,
          message: `This account is registered as ${user.role}, not ${role}`,
        })
      }
    }

    if (user.status !== 'Active') {
      return res.status(403).json({
        success: false,
        message: `Your account is ${user.status.toLowerCase()}`,
      })
    }

    const isMatch = await bcrypt.compare(String(password), user.password)
    if (!isMatch) {
      await recordAuditLog({
        eventType: 'LOGIN',
        actor: user.email || normalizedIdentifier,
        role: user.role,
        action: 'Failed login attempt (invalid password)',
        module: 'Authentication',
        ipAddress: req.ip,
        severity: 'Warning',
      })
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      })
    }

    user.lastLogin = new Date()
    await user.save()

    await recordAuditLog({
      eventType: 'LOGIN',
      actor: user.fullName,
      role: user.role,
      action: `${user.role} JWT login succeeded`,
      module: 'Authentication',
      ipAddress: req.ip,
      severity: 'Info',
    })

    const normalizedRole =
      user.role === 'Lab Technician'
        ? 'Lab'
        : user.role === 'Receptionist'
          ? 'Reception'
          : user.role
    const roleDoc =
      user.role !== 'Admin' &&
      !user.permissions &&
      !APP_ROLE_DEFAULT_PERMISSIONS[normalizedRole]
        ? await Role.findOne({ name: user.role }).lean()
        : null
    const token = signToken(user)
    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        ...user.toSafeObject(),
        permissions:
          user.permissions ||
          APP_ROLE_DEFAULT_PERMISSIONS[normalizedRole] ||
          roleDoc?.permissions ||
          null,
      },
    })
  } catch (err) {
    return next(err)
  }
}

async function generateUniquePatientUhid() {
  for (let i = 0; i < 10; i++) {
    const uhid = `PAT-${Math.floor(2000 + Math.random() * 8000)}`
    const exists = await Patient.findOne({ uhid })
    if (!exists) return uhid
  }
  return `PAT-${Date.now().toString().slice(-5)}`
}

export async function registerPatient(req, res, next) {
  try {
    const { fullName, email, phone, password, age, gender, bloodGroup } =
      req.body

    if (!fullName?.trim() || !email?.trim() || !phone?.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, mobile number, and password are required',
      })
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters',
      })
    }

    const normalizedEmail = String(email).trim().toLowerCase()
    const cleanPhone = String(phone).trim()
    const digitsOnly = cleanPhone.replace(/\D/g, '')
    const lastTen = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : digitsOnly

    const existing = await User.findOne({
      $or: [
        { email: normalizedEmail },
        ...(lastTen.length >= 7 ? [{ phone: { $regex: lastTen } }] : []),
      ],
    })
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email or mobile number already exists',
      })
    }

    const hashedPassword = await bcrypt.hash(String(password), 10)
    const createdUser = await User.create({
      fullName: String(fullName).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: cleanPhone,
      role: 'Patient',
      designation: 'Patient',
      department: 'OPD',
      status: 'Active',
      lastLogin: new Date(),
    })

    const uhid = await generateUniquePatientUhid()
    const createdPatient = await Patient.create({
      userId: createdUser._id,
      uhid,
      name: createdUser.fullName,
      email: createdUser.email,
      phone: createdUser.phone,
      age: Number(age) >= 0 ? Number(age) : 25,
      gender: ['Male', 'Female', 'Other'].includes(gender) ? gender : 'Male',
      bloodGroup: bloodGroup?.trim() || 'O+',
      lastVisit: new Date().toISOString().slice(0, 10),
      totalVisits: 1,
      status: 'Active',
    })

    await recordAuditLog({
      eventType: 'PATIENT_REGISTERED',
      actor: createdUser.fullName,
      role: 'Patient',
      action: `New patient registered via mobile app (${uhid})`,
      module: 'Patient Directory',
      ipAddress: req.ip,
      severity: 'Info',
      details: `${createdUser.fullName} · ${createdUser.phone}`,
    })

    const token = signToken(createdUser)
    return res.status(201).json({
      success: true,
      message: 'Patient registered successfully',
      token,
      user: createdUser.toSafeObject(),
      patient: {
        id: createdPatient._id.toString(),
        uhid: createdPatient.uhid,
        name: createdPatient.name,
      },
    })
  } catch (err) {
    return next(err)
  }
}

export async function getMyAccount(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user.toSafeObject(),
  })
}

export async function updateMyAccount(req, res, next) {
  try {
    const user = req.user
    const { fullName, name, email, phone, designation, department, location } =
      req.body

    const nextEmail = email?.trim().toLowerCase()
    if (nextEmail && nextEmail !== user.email) {
      const duplicate = await User.findOne({
        email: nextEmail,
        _id: { $ne: user._id },
      })
      if (duplicate) {
        if (req.file && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path)
        }
        return res.status(409).json({
          success: false,
          message: 'Email address is already in use',
        })
      }
      user.email = nextEmail
    }

    const nextName = (fullName || name || '').trim()
    if (nextName) user.fullName = nextName
    if (phone !== undefined && phone.trim()) user.phone = phone.trim()
    if (designation !== undefined && designation.trim()) {
      user.designation = designation.trim()
    }
    if (department !== undefined && department.trim()) {
      user.department = department.trim()
    }
    if (location !== undefined && location.trim()) {
      user.location = location.trim()
    }

    if (req.file) {
      if (user.avatarUrl?.startsWith('/uploads/profiles/')) {
        const oldName = path.basename(user.avatarUrl)
        const oldPath = path.join(process.cwd(), 'uploads', 'profiles', oldName)
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath)
      }
      user.avatarUrl = `/uploads/profiles/${req.file.filename}`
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

export async function changePassword(req, res, next) {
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

    const user = await User.findById(req.user._id).select('+password')
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User account not found',
      })
    }

    const matched = await bcrypt.compare(String(currentPassword), user.password)
    if (!matched) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect',
      })
    }

    user.password = await bcrypt.hash(String(newPassword), 10)
    await user.save()

    await recordAuditLog({
      eventType: 'PASSWORD_CHANGED',
      actor: user.fullName,
      role: user.role,
      action: 'Updated account password',
      module: 'Authentication',
      ipAddress: req.ip,
      severity: 'Info',
      details: `${user.email} changed password via mobile app`,
    })

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully',
    })
  } catch (err) {
    return next(err)
  }
}
