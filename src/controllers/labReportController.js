import { LabReport } from '../models/LabReport.js'
import { TestOrder } from '../models/TestOrder.js'

const VALID_SUMMARIES = ['Normal', 'Abnormal', 'Pending']
const VALID_STATUSES = ['Draft', 'Published']

function formatLabReport(doc) {
  return {
    id: doc._id.toString(),
    reportCode: doc.reportCode,
    patientName: doc.patientName,
    testName: doc.testName,
    technician: doc.technician,
    publishedDate: doc.publishedDate,
    resultSummary: doc.resultSummary,
    status: doc.status,
    findings: doc.findings,
    fileName: doc.fileName,
    parameters: (doc.parameters || []).map((p) => ({
      parameter: p.parameter,
      result: p.result,
      normalRange: p.normalRange,
    })),
    createdAt: doc.createdAt,
  }
}

async function generateUniqueCode() {
  for (let i = 0; i < 10; i++) {
    const code = `RPT-${Math.floor(4000 + Math.random() * 6000)}`
    const exists = await LabReport.findOne({ reportCode: code })
    if (!exists) return code
  }
  return `RPT-${Date.now().toString().slice(-5)}`
}

function sanitizeParameters(parameters) {
  if (!Array.isArray(parameters)) return []
  return parameters
    .map((p) => ({
      parameter: p?.parameter?.trim() || '',
      result: p?.result?.trim() || '',
      normalRange: p?.normalRange?.trim() || '',
    }))
    .filter((p) => p.parameter && p.result && p.normalRange)
}

export async function getLabReports(req, res, next) {
  try {
    const filter = {}
    if (req.user?.role === 'Patient' && req.user.fullName) {
      const escaped = req.user.fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.patientName = { $regex: new RegExp(`^${escaped}$`, 'i') }
      filter.status = 'Published'
    } else if (req.user?.role === 'Doctor' && req.user.fullName) {
      const escapedDoc = req.user.fullName
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const docOrders = await TestOrder.find(
        { doctorName: { $regex: new RegExp(`^${escapedDoc}$`, 'i') } },
        'patientName testName',
      ).lean()
      if (docOrders.length === 0) {
        return res.status(200).json({ success: true, labReports: [] })
      }
      filter.$or = docOrders.map((o) => ({
        patientName: o.patientName,
        testName: o.testName,
      }))
    } else if (
      (req.user?.role === 'Lab' || req.user?.role === 'Lab Technician') &&
      req.user.fullName
    ) {
      const escapedLab = req.user.fullName
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const labOrders = await TestOrder.find(
        {
          $or: [
            { labId: req.user._id },
            { labName: '' },
            { labName: { $exists: false } },
            { labName: { $regex: new RegExp(`^${escapedLab}$`, 'i') } },
          ],
        },
        'patientName testName',
      ).lean()
      filter.$or = [
        { technician: { $regex: new RegExp(`^${escapedLab}$`, 'i') } },
        ...labOrders.map((o) => ({
          patientName: o.patientName,
          testName: o.testName,
        })),
      ]
    }
    const docs = await LabReport.find(filter).sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      labReports: docs.map(formatLabReport),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createLabReport(req, res, next) {
  try {
    const {
      patientName,
      testName,
      technician,
      publishedDate,
      resultSummary,
      status,
      findings,
      fileName,
      parameters,
    } = req.body

    if (!patientName?.trim() || !testName?.trim() || !technician?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Patient name, lab test, and technician are required',
      })
    }

    const reportCode = await generateUniqueCode()
    const created = await LabReport.create({
      reportCode,
      patientName: patientName.trim(),
      testName: testName.trim(),
      technician: technician.trim(),
      publishedDate: publishedDate || new Date().toISOString().slice(0, 10),
      resultSummary: VALID_SUMMARIES.includes(resultSummary)
        ? resultSummary
        : 'Pending',
      status: VALID_STATUSES.includes(status) ? status : 'Draft',
      findings: findings?.trim() || '',
      fileName: fileName?.trim() || '',
      parameters: sanitizeParameters(parameters),
    })

    return res.status(201).json({
      success: true,
      labReport: formatLabReport(created),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateLabReport(req, res, next) {
  try {
    const { id } = req.params
    const existing = await LabReport.findById(id)
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Lab report not found',
      })
    }

    if (existing.status === 'Published' && req.user?.role !== 'Admin') {
      return res.status(403).json({
        success: false,
        message: 'Published lab report is locked and cannot be modified',
      })
    }

    const {
      patientName,
      testName,
      technician,
      publishedDate,
      resultSummary,
      status,
      findings,
      fileName,
      parameters,
    } = req.body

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

    if (technician !== undefined) {
      if (!technician.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Technician name cannot be empty',
        })
      }
      existing.technician = technician.trim()
    }

    if (publishedDate !== undefined && publishedDate.trim()) {
      existing.publishedDate = publishedDate.trim()
    }

    if (resultSummary !== undefined && VALID_SUMMARIES.includes(resultSummary)) {
      existing.resultSummary = resultSummary
    }

    if (status !== undefined && VALID_STATUSES.includes(status)) {
      existing.status = status
    }

    if (findings !== undefined) {
      existing.findings = findings.trim()
    }

    if (fileName !== undefined) {
      existing.fileName = fileName.trim()
    }

    if (parameters !== undefined) {
      existing.parameters = sanitizeParameters(parameters)
    }

    await existing.save()

    return res.status(200).json({
      success: true,
      labReport: formatLabReport(existing),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteLabReport(req, res, next) {
  try {
    const { id } = req.params
    const deleted = await LabReport.findByIdAndDelete(id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Lab report not found',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Lab report deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
