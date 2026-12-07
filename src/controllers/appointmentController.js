import { Appointment } from '../models/Appointment.js'
import { recordAuditLog } from '../utils/auditLogger.js'

function formatAppointment(doc) {
  return {
    id: doc._id.toString(),
    code: doc.code,
    patientName: doc.patientName,
    phone: doc.phone,
    doctorName: doc.doctorName,
    department: doc.department,
    date: doc.date,
    time: doc.time,
    type: doc.type,
    status: doc.status,
    createdAt: doc.createdAt,
  }
}

async function generateUniqueCode() {
  for (let i = 0; i < 10; i++) {
    const code = `APT-${Math.floor(1000 + Math.random() * 9000)}`
    const exists = await Appointment.findOne({ code })
    if (!exists) return code
  }
  return `APT-${Date.now().toString().slice(-5)}`
}

export async function getAppointments(_req, res, next) {
  try {
    const docs = await Appointment.find().sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      appointments: docs.map(formatAppointment),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createAppointment(req, res, next) {
  try {
    const {
      patientName,
      phone,
      doctorName,
      department,
      date,
      time,
      type,
      status,
    } = req.body

    if (!patientName?.trim() || !doctorName?.trim() || !department?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Patient name, doctor, and department are required',
      })
    }

    const code = await generateUniqueCode()
    const created = await Appointment.create({
      code,
      patientName: patientName.trim(),
      phone: phone?.trim() || '+91 98250 00000',
      doctorName: doctorName.trim(),
      department: department.trim(),
      date: date || new Date().toISOString().slice(0, 10),
      time: time?.trim() || '10:30 AM',
      type: ['OPD', 'Follow-up', 'Emergency'].includes(type) ? type : 'OPD',
      status: ['Scheduled', 'Checked In', 'Completed', 'Cancelled'].includes(
        status,
      )
        ? status
        : 'Scheduled',
    })

    await recordAuditLog({
      eventType: 'APPOINTMENT_BOOKED',
      actor: req.user.fullName,
      role: req.user.role,
      action: `Booked appointment ${created.code}`,
      module: 'Appointments',
      ipAddress: req.ip,
      severity: 'Info',
      details: `Booked ${created.type} visit for ${created.patientName} with ${created.doctorName} (${created.date} ${created.time})`,
    })

    return res.status(201).json({
      success: true,
      message: 'Appointment booked successfully',
      appointment: formatAppointment(created),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateAppointment(req, res, next) {
  try {
    const appt = await Appointment.findById(req.params.id)
    if (!appt) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      })
    }

    const {
      patientName,
      phone,
      doctorName,
      department,
      date,
      time,
      type,
      status,
    } = req.body

    if (!patientName?.trim() || !doctorName?.trim() || !department?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Patient name, doctor, and department are required',
      })
    }

    appt.patientName = patientName.trim()
    appt.phone = phone?.trim() || '+91 98250 00000'
    appt.doctorName = doctorName.trim()
    appt.department = department.trim()
    if (date) appt.date = date
    if (time?.trim()) appt.time = time.trim()
    if (['OPD', 'Follow-up', 'Emergency'].includes(type)) appt.type = type
    if (
      ['Scheduled', 'Checked In', 'Completed', 'Cancelled'].includes(status)
    ) {
      appt.status = status
    }

    await appt.save()

    return res.status(200).json({
      success: true,
      message: 'Appointment updated successfully',
      appointment: formatAppointment(appt),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteAppointment(req, res, next) {
  try {
    const deleted = await Appointment.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Appointment deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
