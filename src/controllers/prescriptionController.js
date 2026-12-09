import { Prescription } from '../models/Prescription.js'
import { recordAuditLog } from '../utils/auditLogger.js'

function formatPrescription(doc) {
  return {
    id: doc._id.toString(),
    code: doc.code,
    patientName: doc.patientName,
    doctorName: doc.doctorName,
    date: doc.date,
    medicines: (doc.medicines || []).map((m) => ({
      name: m.name,
      dosage: m.dosage,
      duration: m.duration,
    })),
    status: doc.status,
    createdAt: doc.createdAt,
  }
}

async function generateUniqueCode() {
  for (let i = 0; i < 10; i++) {
    const code = `RX-${Math.floor(1000 + Math.random() * 9000)}`
    const exists = await Prescription.findOne({ code })
    if (!exists) return code
  }
  return `RX-${Date.now().toString().slice(-5)}`
}

function sanitizeMedicines(medicines) {
  if (!Array.isArray(medicines)) return []
  return medicines
    .map((m) => ({
      name: m?.name?.trim() || '',
      dosage: m?.dosage?.trim() || '',
      duration: m?.duration?.trim() || '',
    }))
    .filter((m) => m.name && m.dosage && m.duration)
}

export async function getPrescriptions(req, res, next) {
  try {
    const filter = {}
    if (req.user?.role === 'Patient' && req.user.fullName) {
      const escaped = req.user.fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.patientName = { $regex: new RegExp(`^${escaped}$`, 'i') }
    } else if (req.user?.role === 'Doctor' && req.user.fullName) {
      const escaped = req.user.fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.doctorName = { $regex: new RegExp(`^${escaped}$`, 'i') }
    }
    const docs = await Prescription.find(filter).sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      prescriptions: docs.map(formatPrescription),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createPrescription(req, res, next) {
  try {
    const { patientName, doctorName, date, medicines, status } = req.body
    const cleanedMedicines = sanitizeMedicines(medicines)

    if (!patientName?.trim() || !doctorName?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Patient name and doctor name are required',
      })
    }

    if (cleanedMedicines.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one medicine with name, dosage, and duration is required',
      })
    }

    const code = await generateUniqueCode()
    const created = await Prescription.create({
      code,
      patientName: patientName.trim(),
      doctorName: doctorName.trim(),
      date: date || new Date().toISOString().slice(0, 10),
      medicines: cleanedMedicines,
      status: status === 'Dispensed' ? 'Dispensed' : 'Pending',
    })

    await recordAuditLog({
      eventType: 'PRESCRIPTION_CREATED',
      actor: req.user?.fullName || created.doctorName,
      role: req.user?.role || 'Doctor',
      action: `Generated prescription ${created.code} for ${created.patientName}`,
      module: 'Prescriptions',
      ipAddress: req.ip,
      severity: 'Info',
      details: `${cleanedMedicines.length} medicine(s) prescribed`,
    })

    return res.status(201).json({
      success: true,
      prescription: formatPrescription(created),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updatePrescription(req, res, next) {
  try {
    const { id } = req.params
    const existing = await Prescription.findById(id)
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found',
      })
    }

    const { patientName, doctorName, date, medicines, status } = req.body

    if (patientName !== undefined) {
      if (!patientName.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Patient name cannot be empty',
        })
      }
      existing.patientName = patientName.trim()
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

    if (date !== undefined && date.trim()) {
      existing.date = date.trim()
    }

    if (medicines !== undefined) {
      const cleanedMedicines = sanitizeMedicines(medicines)
      if (cleanedMedicines.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'At least one valid medicine is required',
        })
      }
      existing.medicines = cleanedMedicines
    }

    if (status !== undefined) {
      existing.status = status === 'Dispensed' ? 'Dispensed' : 'Pending'
    }

    await existing.save()

    return res.status(200).json({
      success: true,
      prescription: formatPrescription(existing),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deletePrescription(req, res, next) {
  try {
    const { id } = req.params
    const deleted = await Prescription.findByIdAndDelete(id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Prescription deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
