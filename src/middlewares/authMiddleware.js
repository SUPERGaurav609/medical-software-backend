import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { Role } from '../models/Role.js'
import { User } from '../models/User.js'

export const APP_ROLE_DEFAULT_PERMISSIONS = {
  Doctor: {
    dashboard: { view: true, create: false, edit: false, delete: false },
    appointments: { view: true, create: false, edit: true, delete: false },
    patients: { view: true, create: false, edit: false, delete: false },
    consultations: { view: true, create: true, edit: true, delete: false },
    prescriptions: { view: true, create: true, edit: true, delete: false },
    'test-orders': { view: true, create: true, edit: false, delete: false },
    'lab-reports': { view: true, create: false, edit: false, delete: false },
    'lab-catalog': { view: true, create: false, edit: false, delete: false },
    departments: { view: true, create: false, edit: false, delete: false },
    doctors: { view: true, create: false, edit: false, delete: false },
  },
  Reception: {
    dashboard: { view: true, create: false, edit: false, delete: false },
    appointments: { view: true, create: true, edit: true, delete: false },
    patients: { view: true, create: true, edit: true, delete: false },
    doctors: { view: true, create: false, edit: false, delete: false },
    departments: { view: true, create: false, edit: false, delete: false },
    'test-orders': { view: true, create: true, edit: false, delete: false },
    'lab-catalog': { view: true, create: false, edit: false, delete: false },
  },
  Patient: {
    dashboard: { view: true, create: false, edit: false, delete: false },
    appointments: { view: true, create: true, edit: true, delete: false },
    doctors: { view: true, create: false, edit: false, delete: false },
    consultations: { view: true, create: false, edit: false, delete: false },
    prescriptions: { view: true, create: false, edit: false, delete: false },
    'lab-reports': { view: true, create: false, edit: false, delete: false },
    'lab-catalog': { view: true, create: false, edit: false, delete: false },
    'test-orders': { view: true, create: true, edit: false, delete: false },
  },
  Lab: {
    dashboard: { view: true, create: false, edit: false, delete: false },
    'test-orders': { view: true, create: true, edit: true, delete: false },
    'lab-reports': { view: true, create: true, edit: true, delete: false },
    'lab-catalog': { view: true, create: false, edit: false, delete: false },
    patients: { view: true, create: false, edit: false, delete: false },
    doctors: { view: true, create: false, edit: false, delete: false },
  },
}

const METHOD_ACTION_MAP = {
  GET: 'view',
  HEAD: 'view',
  POST: 'create',
  PUT: 'edit',
  PATCH: 'edit',
  DELETE: 'delete',
}

export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization ?? ''
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authorization token missing',
      })
    }

    const token = authHeader.slice(7).trim()
    const decoded = jwt.verify(token, env.jwtSecret)

    const user = await User.findById(decoded.id)
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account not found',
      })
    }
    if (user.status !== 'Active') {
      return res.status(403).json({
        success: false,
        message: `Account is ${user.status.toLowerCase()}`,
      })
    }

    req.user = user
    if (user.role !== 'Admin') {
      if (user.permissions && typeof user.permissions === 'object') {
        req.userPermissions = user.permissions
      } else {
        const normalizedRole =
          user.role === 'Lab Technician'
            ? 'Lab'
            : user.role === 'Receptionist'
              ? 'Reception'
              : user.role
        if (APP_ROLE_DEFAULT_PERMISSIONS[normalizedRole]) {
          req.userPermissions = APP_ROLE_DEFAULT_PERMISSIONS[normalizedRole]
        } else {
          const roleDoc = await Role.findOne({ name: user.role }).lean()
          req.userPermissions = roleDoc?.permissions || {}
        }
      }
    } else {
      req.userPermissions = null
    }
    return next()
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired token',
    })
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied for this role',
      })
    }
    return next()
  }
}

export function requireModulePermission(moduleId) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized',
      })
    }
    if (req.user.role === 'Admin') {
      return next()
    }
    const action = METHOD_ACTION_MAP[req.method] || 'view'
    const allowed = Boolean(req.userPermissions?.[moduleId]?.[action])
    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: `Access denied: missing "${action}" permission for ${moduleId}`,
      })
    }
    return next()
  }
}
