import { AuditLog } from '../models/AuditLog.js'

function formatAuditLog(doc) {
  const ts = doc.createdAt ? new Date(doc.createdAt) : new Date()
  const timestamp = `${ts.toISOString().slice(0, 10)} ${ts.toISOString().slice(11, 19)}`
  return {
    id: doc._id.toString(),
    timestamp,
    actor: doc.actor,
    role: doc.role,
    eventType: doc.eventType,
    action: doc.action,
    module: doc.module,
    ipAddress: doc.ipAddress,
    severity: doc.severity,
    details: doc.details,
    method: doc.method,
    path: doc.path,
  }
}

export async function getAuditLogs(_req, res, next) {
  try {
    const docs = await AuditLog.find().sort({ createdAt: -1 }).limit(250)
    const logs = docs.map(formatAuditLog)
    const eventTypes = Array.from(new Set(logs.map((l) => l.eventType))).filter(
      Boolean
    )

    return res.status(200).json({
      success: true,
      logs,
      eventTypes,
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteAuditLog(req, res, next) {
  try {
    const { id } = req.params
    const deleted = await AuditLog.findByIdAndDelete(id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Audit log not found',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Audit log deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
