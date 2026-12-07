import { AuditLog } from '../models/AuditLog.js'

export async function recordAuditLog({
  eventType,
  actor,
  role = 'Admin',
  action,
  module,
  ipAddress = '127.0.0.1',
  severity = 'Info',
  details = '',
}) {
  try {
    await AuditLog.create({
      eventType,
      actor,
      role,
      action,
      module,
      ipAddress,
      severity,
      details,
    })
  } catch (err) {
    console.error('Audit log error:', err.message)
  }
}
