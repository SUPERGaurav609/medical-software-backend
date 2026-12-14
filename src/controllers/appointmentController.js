import { Appointment } from '../models/Appointment.js'
import { Doctor } from '../models/Doctor.js'
import { Patient } from '../models/Patient.js'
import { User } from '../models/User.js'
import { recordAuditLog } from '../utils/auditLogger.js'

function formatAppointment(doc, avatarMaps = {}) {
  const {
    patientByName,
    patientByPhone,
    patientInfoByName,
    patientInfoByPhone,
    doctorByName,
    doctorInfoByName,
    queueByKey,
  } = avatarMaps
  const nameKey = (doc.patientName || '').trim().toLowerCase()
  const phoneKey = (doc.phone || '').trim()
  const docKey = (doc.doctorName || '').trim().toLowerCase()
  const patientAvatarUrl =
    doc.patientAvatarUrl ||
    patientByName?.get(nameKey) ||
    patientByPhone?.get(phoneKey) ||
    ''
  const patientInfo =
    patientInfoByName?.get(nameKey) || patientInfoByPhone?.get(phoneKey)
  const doctorAvatarUrl =
    doc.doctorAvatarUrl || doctorByName?.get(docKey) || ''

  const qKey = `${docKey}|${doc.date || ''}`
  const qList = queueByKey?.get(qKey) || []
  const idx = qList.findIndex((q) => q._id.toString() === doc._id.toString())
  const queuePosition = idx >= 0 ? idx + 1 : 0
  const queueTotal = qList.length
  let patientsAhead = 0
  let currentlyServing = ''
  for (let i = 0; i < qList.length; i++) {
    const q = qList[i]
    if (!currentlyServing && q.status === 'Checked In') {
      currentlyServing = q.code || ''
    }
    if (idx > 0 && i < idx && (q.status === 'Scheduled' || q.status === 'Checked In')) {
      patientsAhead++
    }
  }

  const docInfo = doctorInfoByName?.get(docKey)
  const appliesToDate =
    docInfo && (!docInfo.queueDate || docInfo.queueDate === doc.date)
  const delayMinutes = appliesToDate ? Number(docInfo.queueDelayMinutes || 0) : 0
  const delayReason = appliesToDate ? docInfo.queueStatusReason || '' : ''
  const estimatedWaitMinutes =
    doc.status === 'Cancelled' || doc.status === 'Completed'
      ? 0
      : Math.max(0, patientsAhead * 15 + delayMinutes)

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
    patientAvatarUrl,
    patientAge: Number(patientInfo?.age || 0),
    patientGender: patientInfo?.gender || '',
    patientUhid: patientInfo?.uhid || '',
    doctorAvatarUrl,
    queuePosition,
    queueTotal,
    patientsAhead,
    currentlyServing,
    delayMinutes,
    delayReason,
    estimatedWaitMinutes,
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

export async function getAppointments(req, res, next) {
  try {
    const filter = {}
    if (req.user?.role === 'Doctor' && req.user.fullName) {
      const escaped = req.user.fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.doctorName = { $regex: new RegExp(`^${escaped}$`, 'i') }
    } else if (req.user?.role === 'Patient' && req.user.fullName) {
      const escaped = req.user.fullName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.$or = [
        { patientName: { $regex: new RegExp(`^${escaped}$`, 'i') } },
        ...(req.user.phone ? [{ phone: req.user.phone }] : []),
      ]
    }
    const docs = await Appointment.find(filter).sort({ createdAt: -1 })
    const [patients, patientUsers, doctors, allActiveAppts] = await Promise.all([
      Patient.find({}, 'name phone avatarUrl age gender uhid').lean(),
      User.find({ role: 'Patient' }, 'fullName phone avatarUrl').lean(),
      Doctor.find(
        {},
        'name avatarUrl queueDelayMinutes queueStatusReason queueDate',
      ).lean(),
      Appointment.find(
        { status: { $in: ['Scheduled', 'Checked In'] } },
        'code doctorName date status createdAt',
      )
        .sort({ createdAt: 1 })
        .lean(),
    ])
    const patientByName = new Map()
    const patientByPhone = new Map()
    const patientInfoByName = new Map()
    const patientInfoByPhone = new Map()
    for (const u of patientUsers) {
      if (u.avatarUrl) {
        if (u.fullName) {
          patientByName.set(u.fullName.trim().toLowerCase(), u.avatarUrl)
        }
        if (u.phone) patientByPhone.set(u.phone.trim(), u.avatarUrl)
      }
    }
    for (const p of patients) {
      if (p.name) patientInfoByName.set(p.name.trim().toLowerCase(), p)
      if (p.phone) patientInfoByPhone.set(p.phone.trim(), p)
      if (p.avatarUrl) {
        if (p.name) patientByName.set(p.name.trim().toLowerCase(), p.avatarUrl)
        if (p.phone) patientByPhone.set(p.phone.trim(), p.avatarUrl)
      }
    }
    const doctorByName = new Map()
    const doctorInfoByName = new Map()
    for (const d of doctors) {
      if (d.name) {
        const key = d.name.trim().toLowerCase()
        if (d.avatarUrl) doctorByName.set(key, d.avatarUrl)
        doctorInfoByName.set(key, d)
      }
    }
    const queueByKey = new Map()
    for (const q of allActiveAppts) {
      const qKey = `${(q.doctorName || '').trim().toLowerCase()}|${q.date || ''}`
      if (!queueByKey.has(qKey)) queueByKey.set(qKey, [])
      queueByKey.get(qKey).push(q)
    }
    const avatarMaps = {
      patientByName,
      patientByPhone,
      patientInfoByName,
      patientInfoByPhone,
      doctorByName,
      doctorInfoByName,
      queueByKey,
    }
    return res.status(200).json({
      success: true,
      appointments: docs.map((doc) => formatAppointment(doc, avatarMaps)),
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

    const nextPatientName =
      patientName !== undefined ? patientName.trim() : appt.patientName
    const nextDoctorName =
      doctorName !== undefined ? doctorName.trim() : appt.doctorName
    const nextDepartment =
      department !== undefined ? department.trim() : appt.department

    if (!nextPatientName || !nextDoctorName || !nextDepartment) {
      return res.status(400).json({
        success: false,
        message: 'Patient name, doctor, and department are required',
      })
    }

    appt.patientName = nextPatientName
    if (phone !== undefined && phone.trim()) appt.phone = phone.trim()
    appt.doctorName = nextDoctorName
    appt.department = nextDepartment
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

export async function updateDoctorQueueStatus(req, res, next) {
  try {
    if (!['Doctor', 'Admin'].includes(req.user?.role)) {
      return res.status(403).json({
        success: false,
        message: 'Only doctors or admins can update queue delay status',
      })
    }

    const { delayMinutes, reason, date, doctorName } = req.body
    const parsedDelay = Number(delayMinutes ?? 0)
    if (Number.isNaN(parsedDelay)) {
      return res.status(400).json({
        success: false,
        message: 'delayMinutes must be a valid number',
      })
    }

    const targetName = (doctorName || req.user.fullName || '').trim()
    const escaped = targetName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const doctor = await Doctor.findOne({
      $or: [
        { userId: req.user._id },
        ...(targetName ? [{ name: { $regex: new RegExp(`^${escaped}$`, 'i') } }] : []),
      ],
    })

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor profile not found',
      })
    }

    doctor.queueDelayMinutes = parsedDelay
    doctor.queueStatusReason = (reason || '').trim()
    doctor.queueDate = (date || new Date().toISOString().slice(0, 10)).trim()
    doctor.queueUpdatedAt = new Date()
    await doctor.save()

    await recordAuditLog({
      eventType: 'QUEUE_STATUS_UPDATED',
      actor: req.user.fullName,
      role: req.user.role,
      action: `Updated queue status (${parsedDelay >= 0 ? `+${parsedDelay}` : parsedDelay} min${doctor.queueStatusReason ? `: ${doctor.queueStatusReason}` : ''})`,
      module: 'Appointments',
      ipAddress: req.ip,
    })

    return res.status(200).json({
      success: true,
      message: 'Queue status updated successfully',
      queueStatus: {
        doctorName: doctor.name,
        delayMinutes: doctor.queueDelayMinutes,
        reason: doctor.queueStatusReason,
        date: doctor.queueDate,
      },
    })
  } catch (err) {
    return next(err)
  }
}
