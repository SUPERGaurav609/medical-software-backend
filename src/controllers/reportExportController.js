import { Appointment } from '../models/Appointment.js'
import { Consultation } from '../models/Consultation.js'
import { Department } from '../models/Department.js'
import { Doctor } from '../models/Doctor.js'
import { LabReport } from '../models/LabReport.js'
import { Patient } from '../models/Patient.js'
import { Prescription } from '../models/Prescription.js'
import { ReportExport } from '../models/ReportExport.js'
import { TestOrder } from '../models/TestOrder.js'

const REPORT_CONFIG = {
  appointments: {
    label: 'Appointments Summary',
    category: 'Appointments',
    model: Appointment,
    dateField: 'date',
    columns: ['tokenNo', 'patientName', 'doctorName', 'department', 'date', 'timeSlot', 'status'],
  },
  patients: {
    label: 'Patient Directory',
    category: 'Patients',
    model: Patient,
    dateField: 'lastVisit',
    columns: ['uhid', 'name', 'age', 'gender', 'phone', 'bloodGroup', 'lastVisit'],
  },
  consultations: {
    label: 'Consultation Records',
    category: 'Consultations',
    model: Consultation,
    dateField: 'date',
    columns: ['code', 'patientName', 'doctorName', 'department', 'date', 'diagnosis', 'status'],
  },
  prescriptions: {
    label: 'Prescriptions Register',
    category: 'Prescriptions',
    model: Prescription,
    dateField: 'date',
    columns: ['code', 'patientName', 'doctorName', 'date', 'status'],
  },
  'test-orders': {
    label: 'Lab Test Orders',
    category: 'Test Orders',
    model: TestOrder,
    dateField: 'orderDate',
    columns: ['orderCode', 'patientName', 'testName', 'doctorName', 'orderDate', 'priority', 'status'],
  },
  'lab-reports': {
    label: 'Lab Reports',
    category: 'Lab Reports',
    model: LabReport,
    dateField: 'publishedDate',
    columns: ['reportCode', 'patientName', 'testName', 'technician', 'publishedDate', 'resultSummary', 'status'],
  },
  doctors: {
    label: 'Doctors Directory',
    category: 'Doctors',
    model: Doctor,
    dateField: null,
    columns: ['name', 'email', 'phone', 'department', 'specialization', 'status'],
  },
  departments: {
    label: 'Departments List',
    category: 'Departments',
    model: Department,
    dateField: null,
    columns: ['name', 'head', 'status'],
  },
}

function formatSize(byteLength) {
  if (byteLength < 1024) return `${byteLength} B`
  if (byteLength < 1024 * 1024) return `${(byteLength / 1024).toFixed(1)} KB`
  return `${(byteLength / (1024 * 1024)).toFixed(2)} MB`
}

function escapeCsv(val) {
  const str = val === null || val === undefined ? '' : String(val)
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function toCsv(rows, columns) {
  const header = columns.join(',')
  const body = rows.map((row) =>
    columns.map((col) => escapeCsv(row[col])).join(',')
  )
  return [header, ...body].join('\n')
}

function formatExportMeta(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    reportType: doc.reportType,
    category: doc.category,
    format: doc.format,
    fromDate: doc.fromDate,
    toDate: doc.toDate,
    recordCount: doc.recordCount,
    generatedBy: doc.generatedBy,
    size: doc.size,
    generatedAt: doc.createdAt
      ? new Date(doc.createdAt).toISOString().slice(0, 10)
      : '',
    createdAt: doc.createdAt,
  }
}

export async function getExports(_req, res, next) {
  try {
    const docs = await ReportExport.find()
      .select('-content -records')
      .sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      exports: docs.map(formatExportMeta),
    })
  } catch (err) {
    return next(err)
  }
}

export async function generateExport(req, res, next) {
  try {
    const { reportType, fromDate, toDate, format } = req.body
    const cfg = REPORT_CONFIG[reportType]
    if (!cfg) {
      return res.status(400).json({
        success: false,
        message: 'Invalid report type selected',
      })
    }

    const fmt = format === 'JSON' ? 'JSON' : 'CSV'
    const from = fromDate || new Date().toISOString().slice(0, 10)
    const to = toDate || new Date().toISOString().slice(0, 10)

    const query = {}
    if (cfg.dateField && from && to) {
      query[cfg.dateField] = { $gte: from, $lte: to }
    }

    const docs = await cfg.model.find(query).sort({ createdAt: -1 }).lean()
    const cleanRows = docs.map((doc) => {
      const out = {}
      for (const col of cfg.columns) {
        out[col] = doc[col] ?? ''
      }
      return out
    })

    const fileName = `${cfg.label.replace(/\s+/g, '_')}_${to}.${fmt.toLowerCase()}`
    const content =
      fmt === 'CSV'
        ? toCsv(cleanRows, cfg.columns)
        : JSON.stringify(
            {
              hospital: 'BHUJ ENTERPRISES',
              report: cfg.label,
              category: cfg.category,
              dateRange: { from, to },
              recordCount: cleanRows.length,
              generatedBy: req.user?.name || 'Admin',
              generatedAt: new Date().toISOString(),
              records: cleanRows,
            },
            null,
            2
          )

    const size = formatSize(Buffer.byteLength(content, 'utf8'))
    const created = await ReportExport.create({
      name: fileName,
      reportType,
      category: cfg.category,
      format: fmt,
      fromDate: from,
      toDate: to,
      recordCount: cleanRows.length,
      generatedBy: req.user?.name || 'Admin',
      size,
      columns: cfg.columns,
      records: cleanRows,
      content,
    })

    return res.status(201).json({
      success: true,
      exportItem: {
        ...formatExportMeta(created),
        columns: created.columns,
        records: created.records,
        content: created.content,
      },
    })
  } catch (err) {
    return next(err)
  }
}

export async function getExportById(req, res, next) {
  try {
    const { id } = req.params
    const doc = await ReportExport.findById(id)
    if (!doc) {
      return res.status(404).json({
        success: false,
        message: 'Export record not found',
      })
    }

    return res.status(200).json({
      success: true,
      exportItem: {
        ...formatExportMeta(doc),
        columns: doc.columns || [],
        records: doc.records || [],
        content: doc.content,
      },
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteExport(req, res, next) {
  try {
    const { id } = req.params
    const deleted = await ReportExport.findByIdAndDelete(id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Export record not found',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Export record deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
