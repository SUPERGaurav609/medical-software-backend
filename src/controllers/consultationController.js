import { Consultation } from '../models/Consultation.js'
import { recordAuditLog } from '../utils/auditLogger.js'

function formatConsultation(doc) {
  return {
    id: doc._id.toString(),
    code: doc.code,
    patientName: doc.patientName,
    doctorName: doc.doctorName,
    department: doc.department,
    date: doc.date,
    diagnosis: doc.diagnosis,
    vitals: doc.vitals,
    notes: doc.notes,
    status: doc.status,
    createdAt: doc.createdAt,
  }
}

async function generateUniqueCode() {
  for (let i = 0; i < 10; i++) {
    const code = `CON-${Math.floor(3000 + Math.random() * 7000)}`
    const exists = await Consultation.findOne({ code })
    if (!exists) return code
  }
  return `CON-${Date.now().toString().slice(-5)}`
}

export async function getConsultations(req, res, next) {
  try {
    const filter = {}
    if (req.user?.role === 'Patient' && req.user.fullName) {
      const escaped = req.user.fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.patientName = { $regex: new RegExp(`^${escaped}$`, 'i') }
    } else if (req.user?.role === 'Doctor' && req.user.fullName) {
      const escaped = req.user.fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.doctorName = { $regex: new RegExp(`^${escaped}$`, 'i') }
    }
    const docs = await Consultation.find(filter).sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      consultations: docs.map(formatConsultation),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createConsultation(req, res, next) {
  try {
    const {
      patientName,
      doctorName,
      department,
      date,
      diagnosis,
      vitals,
      notes,
      status,
    } = req.body

    const resolvedPatientName = patientName?.trim()
    const resolvedDoctorName =
      doctorName?.trim() || req.user?.fullName?.trim() || ''
    const resolvedDepartment =
      department?.trim() || req.user?.department?.trim() || 'General'

    if (
      !resolvedPatientName ||
      !resolvedDoctorName ||
      !resolvedDepartment ||
      !diagnosis?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Patient name, doctor, department, and diagnosis are required',
      })
    }

    const code = await generateUniqueCode()
    const created = await Consultation.create({
      code,
      patientName: resolvedPatientName,
      doctorName: resolvedDoctorName,
      department: resolvedDepartment,
      date: date || new Date().toISOString().slice(0, 10),
      diagnosis: diagnosis.trim(),
      vitals: vitals?.trim() || 'BP: 120/80 mmHg | Pulse: 76 bpm',
      notes: notes?.trim() || '',
      status: status === 'Follow-up Due' ? 'Follow-up Due' : 'Completed',
    })

    await recordAuditLog({
      eventType: 'CONSULTATION_CREATED',
      actor: req.user?.fullName || created.doctorName,
      role: req.user?.role || 'Doctor',
      action: `Saved consultation ${created.code} for ${created.patientName}`,
      module: 'Consultations',
      ipAddress: req.ip,
      severity: 'Info',
      details: `Diagnosis: ${created.diagnosis}`,
    })

    return res.status(201).json({
      success: true,
      message: 'Consultation record saved',
      consultation: formatConsultation(created),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateConsultation(req, res, next) {
  try {
    const record = await Consultation.findById(req.params.id)
    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Consultation record not found',
      })
    }

    const {
      patientName,
      doctorName,
      department,
      date,
      diagnosis,
      vitals,
      notes,
      status,
    } = req.body

    if (
      !patientName?.trim() ||
      !doctorName?.trim() ||
      !department?.trim() ||
      !diagnosis?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Patient name, doctor, department, and diagnosis are required',
      })
    }

    record.patientName = patientName.trim()
    record.doctorName = doctorName.trim()
    record.department = department.trim()
    if (date) record.date = date
    record.diagnosis = diagnosis.trim()
    record.vitals = vitals?.trim() || ''
    record.notes = notes?.trim() || ''
    if (status === 'Completed' || status === 'Follow-up Due') {
      record.status = status
    }

    await record.save()

    return res.status(200).json({
      success: true,
      message: 'Consultation record updated',
      consultation: formatConsultation(record),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteConsultation(req, res, next) {
  try {
    const deleted = await Consultation.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Consultation record not found',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Consultation record deleted',
    })
  } catch (err) {
    return next(err)
  }
}
