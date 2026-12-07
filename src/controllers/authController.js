import bcrypt from 'bcryptjs'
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
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      })
    }

    const normalizedEmail = String(email).trim().toLowerCase()
    const user = await User.findOne({ email: normalizedEmail }).select(
      '+password',
    )

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      })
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
        actor: normalizedEmail,
        role: user.role,
        action: 'Failed login attempt (invalid password)',
        module: 'Authentication',
        ipAddress: req.ip,
        severity: 'Warning',
      })
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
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

    const token = signToken(user)
    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: user.toSafeObject(),
    })
  } catch (err) {
    return next(err)
  }
}
