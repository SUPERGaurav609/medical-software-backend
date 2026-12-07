import { AuditLog } from '../models/AuditLog.js'

const MODULE_LABELS = {
  auth: 'Authentication',
  admin: 'Admin Profile',
  departments: 'Departments',
  doctors: 'Doctors',
  'lab-tests': 'Lab Catalog',
  users: 'Users',
  credentials: 'Staff Credentials',
  roles: 'Roles & Permissions',
  appointments: 'Appointments',
  patients: 'Patients',
  consultations: 'Consultations',
  prescriptions: 'Prescriptions',
  'test-orders': 'Test Orders',
  'lab-reports': 'Lab Reports',
  'reports-export': 'Reports & Export',
}

function resolveEventMeta(req, statusCode) {
  const cleanPath = (req.originalUrl || req.url || '').split('?')[0]
  const parts = cleanPath.replace(/^\/api\/v1\/?/, '').split('/').filter(Boolean)
  const slug = parts[0] || 'system'
  const moduleName = MODULE_LABELS[slug] || slug

  let eventType = 'UPDATE_RECORD'
  let action = `${req.method} request in ${moduleName}`
  let severity = 'Info'

  if (slug === 'auth') {
    eventType = statusCode >= 400 ? 'AUTH_FAILED' : 'AUTH_LOGIN'
    action =
      statusCode >= 400
        ? `Failed login attempt (${req.body?.email || 'unknown'})`
        : `User signed in (${req.body?.email || 'Admin'})`
    severity = statusCode >= 400 ? 'Critical' : 'Info'
  } else if (slug === 'reports-export' && req.method === 'POST') {
    eventType = 'EXPORT_REPORT'
    action = `Generated ${req.body?.reportType || 'custom'} report (${req.body?.format || 'CSV'})`
  } else if (req.method === 'POST') {
    eventType = 'CREATE_RECORD'
    action = `Created record in ${moduleName}`
  } else if (req.method === 'PUT' || req.method === 'PATCH') {
    eventType = 'UPDATE_RECORD'
    action = `Updated record in ${moduleName}`
  } else if (req.method === 'DELETE') {
    eventType = 'DELETE_RECORD'
    action = `Deleted record in ${moduleName}`
    severity = 'Warning'
  }

  if (statusCode >= 500) {
    severity = 'Critical'
  } else if (statusCode >= 400 && severity === 'Info') {
    severity = 'Warning'
  }

  return { eventType, action, moduleName, severity, cleanPath }
}

export function auditMiddleware(req, res, next) {
  const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)
  const cleanPath = (req.originalUrl || req.url || '').split('?')[0]
  if (!mutating || cleanPath.includes('/audit-logs')) {
    return next()
  }

  res.on('finish', () => {
    const { eventType, action, moduleName, severity, cleanPath: path } =
      resolveEventMeta(req, res.statusCode)
    const forwarded = req.headers['x-forwarded-for']
    const ipAddress =
      (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
      req.ip ||
      '127.0.0.1'

    AuditLog.create({
      actor: req.user?.name || req.body?.email || 'System',
      role: req.user?.role || 'Admin',
      eventType,
      action,
      module: moduleName,
      ipAddress,
      severity,
      details: `${req.method} ${path} -> HTTP ${res.statusCode}`,
      method: req.method,
      path,
    }).catch((err) => {
      console.error('AuditLog write error:', err.message)
    })
  })

  return next()
}
