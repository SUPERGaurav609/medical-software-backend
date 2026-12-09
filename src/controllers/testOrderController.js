import { TestOrder } from '../models/TestOrder.js'
import { recordAuditLog } from '../utils/auditLogger.js'

const VALID_PRIORITIES = ['Normal', 'Urgent', 'Stat']
const VALID_STAGES = [
  'Requested',
  'Accepted',
  'Sample Collected',
  'Processing',
  'Completed',
  'Published',
]

function formatTestOrder(doc) {
  return {
    id: doc._id.toString(),
    orderCode: doc.orderCode,
    patientName: doc.patientName,
    testName: doc.testName,
    doctorName: doc.doctorName,
    orderDate: doc.orderDate,
    priority: doc.priority,
    status: doc.status,
    createdAt: doc.createdAt,
  }
}

async function generateUniqueCode() {
  for (let i = 0; i < 10; i++) {
    const code = `ORD-${Math.floor(1000 + Math.random() * 9000)}`
    const exists = await TestOrder.findOne({ orderCode: code })
    if (!exists) return code
  }
  return `ORD-${Date.now().toString().slice(-5)}`
}

export async function getTestOrders(req, res, next) {
  try {
    const query = {}
    if (req.user?.role === 'Patient') {
      const escapedName = (req.user.name || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      query.patientName = { $regex: new RegExp(`^${escapedName}$`, 'i') }
    }
    const docs = await TestOrder.find(query).sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      testOrders: docs.map(formatTestOrder),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createTestOrder(req, res, next) {
  try {
    const { patientName, testName, doctorName, orderDate, priority, status } =
      req.body

    if (!patientName?.trim() || !testName?.trim() || !doctorName?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Patient name, lab test, and doctor name are required',
      })
    }

    const orderCode = await generateUniqueCode()
    const created = await TestOrder.create({
      orderCode,
      patientName: patientName.trim(),
      testName: testName.trim(),
      doctorName: doctorName.trim(),
      orderDate: orderDate || new Date().toISOString().slice(0, 10),
      priority: VALID_PRIORITIES.includes(priority) ? priority : 'Normal',
      status: VALID_STAGES.includes(status) ? status : 'Requested',
    })

    await recordAuditLog({
      eventType: 'TEST_ORDER_CREATED',
      actor: req.user?.fullName || created.doctorName,
      role: req.user?.role || 'Doctor',
      action: `Ordered ${created.testName} (${created.orderCode}) for ${created.patientName}`,
      module: 'Test Orders',
      ipAddress: req.ip,
      severity: 'Info',
      details: `Priority: ${created.priority}`,
    })

    return res.status(201).json({
      success: true,
      testOrder: formatTestOrder(created),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateTestOrder(req, res, next) {
  try {
    const { id } = req.params
    const existing = await TestOrder.findById(id)
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Test order not found',
      })
    }

    const { patientName, testName, doctorName, orderDate, priority, status } =
      req.body

    if (patientName !== undefined) {
      if (!patientName.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Patient name cannot be empty',
        })
      }
      existing.patientName = patientName.trim()
    }

    if (testName !== undefined) {
      if (!testName.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Lab test cannot be empty',
        })
      }
      existing.testName = testName.trim()
    }

    if (doctorName !== undefined) {
      if (!doctorName.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Doctor name cannot be empty',
        })
      }
      existing.doctorName = doctorName.trim()
    }

    if (orderDate !== undefined && orderDate.trim()) {
      existing.orderDate = orderDate.trim()
    }

    if (priority !== undefined && VALID_PRIORITIES.includes(priority)) {
      existing.priority = priority
    }

    if (status !== undefined && VALID_STAGES.includes(status)) {
      existing.status = status
    }

    await existing.save()

    return res.status(200).json({
      success: true,
      testOrder: formatTestOrder(existing),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteTestOrder(req, res, next) {
  try {
    const { id } = req.params
    const deleted = await TestOrder.findByIdAndDelete(id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Test order not found',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Test order deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
