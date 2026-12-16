import { LabReport } from '../models/LabReport.js'
import { TestOrder } from '../models/TestOrder.js'
import { User } from '../models/User.js'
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

function formatTestOrder(doc, publishedKeys = null) {
  const key = `${(doc.patientName || '').trim().toLowerCase()}|${(doc.testName || '').trim().toLowerCase()}`
  const reportPublished = Boolean(publishedKeys?.has(key))
  const effectiveStatus = reportPublished
    ? 'Published'
    : doc.status === 'Published' && publishedKeys
      ? 'Completed'
      : doc.status

  return {
    id: doc._id.toString(),
    orderCode: doc.orderCode,
    patientName: doc.patientName,
    testName: doc.testName,
    doctorName: doc.doctorName,
    labId: doc.labId ? doc.labId.toString() : '',
    labName: doc.labName || '',
    orderDate: doc.orderDate,
    priority: doc.priority,
    status: effectiveStatus,
    hasPublishedReport: reportPublished,
    createdAt: doc.createdAt,
  }
}

export async function getAvailableLabs(_req, res, next) {
  try {
    const labs = await User.find({
      role: { $in: ['Lab', 'Lab Technician'] },
      status: 'Active',
    })
      .select('fullName department hospitalName phone')
      .sort({ fullName: 1 })
      .lean()

    return res.status(200).json({
      success: true,
      labs: labs.map((l) => ({
        id: l._id.toString(),
        name: l.fullName,
        department: l.department || 'Pathology & Diagnostics',
        hospitalName: l.hospitalName || 'Main Lab',
        phone: l.phone || '',
      })),
    })
  } catch (err) {
    return next(err)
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
      const escapedName = (req.user.fullName || req.user.name || '')
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      query.patientName = { $regex: new RegExp(`^${escapedName}$`, 'i') }
    } else if (req.user?.role === 'Doctor' && req.user.fullName) {
      const escapedDoc = req.user.fullName
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      query.doctorName = { $regex: new RegExp(`^${escapedDoc}$`, 'i') }
    } else if (
      req.user?.role === 'Lab' ||
      req.user?.role === 'Lab Technician'
    ) {
      const escapedLab = (req.user.fullName || '')
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      query.$or = [
        { labId: req.user._id },
        { labName: '' },
        { labName: { $exists: false } },
        ...(escapedLab
          ? [{ labName: { $regex: new RegExp(`^${escapedLab}$`, 'i') } }]
          : []),
      ]
    }

    const [docs, publishedReports] = await Promise.all([
      TestOrder.find(query).sort({ createdAt: -1 }),
      LabReport.find({ status: 'Published' }, 'patientName testName').lean(),
    ])

    const publishedKeys = new Set(
      publishedReports.map(
        (r) =>
          `${(r.patientName || '').trim().toLowerCase()}|${(r.testName || '').trim().toLowerCase()}`,
      ),
    )

    return res.status(200).json({
      success: true,
      testOrders: docs.map((d) => formatTestOrder(d, publishedKeys)),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createTestOrder(req, res, next) {
  try {
    const {
      patientName,
      testName,
      doctorName,
      labId,
      labName,
      orderDate,
      priority,
      status,
    } = req.body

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
      labId: labId || null,
      labName: labName?.trim() || '',
      orderDate: orderDate || new Date().toISOString().slice(0, 10),
      priority: VALID_PRIORITIES.includes(priority) ? priority : 'Normal',
      status: VALID_STAGES.includes(status) ? status : 'Requested',
    })

    await recordAuditLog({
      eventType: 'TEST_ORDER_CREATED',
      actor: req.user?.fullName || created.doctorName,
      role: req.user?.role || 'Doctor',
      action: `Ordered ${created.testName} (${created.orderCode}) for ${created.patientName}${created.labName ? ` → ${created.labName}` : ''}`,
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
