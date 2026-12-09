import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { Appointment } from '../models/Appointment.js'
import { Doctor } from '../models/Doctor.js'
import { LabReport } from '../models/LabReport.js'
import { User } from '../models/User.js'
import {
  buildHospitalFilter,
  resolveHospitalForWrite,
} from '../utils/hospitalScope.js'

function deleteLocalUpload(avatarUrl) {
  if (!avatarUrl || !avatarUrl.startsWith('/uploads/')) return
  const relativePath = avatarUrl.replace(/^\/+/, '')
  const fullPath = path.resolve(process.cwd(), relativePath)
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath)
  }
}

function formatDoctor(doc) {
  return {
    id: doc._id.toString(),
    userId: doc.userId ? doc.userId.toString() : '',
    name: doc.name,
    email: doc.email || '',
    phone: doc.phone || '',
    avatarUrl: doc.avatarUrl || '',
    department: doc.department,
    hospitalId: doc.hospitalId ? doc.hospitalId.toString() : '',
    hospitalName: doc.hospitalName || '',
    specialization: doc.specialization,
    qualifications: doc.qualifications,
    fee: doc.fee,
    room: doc.room,
    schedule: doc.schedule,
    status: doc.status,
    createdAt: doc.createdAt,
  }
}

export async function getDoctors(req, res, next) {
  try {
    const filter = buildHospitalFilter(req)
    const docs = await Doctor.find(filter).sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      doctors: docs.map(formatDoctor),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createDoctor(req, res, next) {
  try {
    const {
      name,
      email,
      phone,
      password,
      department,
      hospitalId,
      specialization,
      qualifications,
      fee,
      room,
      schedule,
      status,
    } = req.body

    if (!name?.trim() || !specialization?.trim() || !department?.trim()) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path)
      }
      return res.status(400).json({
        success: false,
        message: 'Doctor name, department, and specialization are required',
      })
    }

    const normalizedEmail = email?.trim().toLowerCase() || ''
    if (normalizedEmail) {
      const existingUser = await User.findOne({ email: normalizedEmail })
      if (existingUser) {
        if (req.file && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path)
        }
        return res.status(409).json({
          success: false,
          message: `An account with email "${normalizedEmail}" already exists`,
        })
      }
    }

    const hospital = await resolveHospitalForWrite(req, hospitalId)
    const avatarUrl = req.file ? `/uploads/profiles/${req.file.filename}` : ''
    const cleanPhone = phone?.trim() || '+91 98765 00000'
    const cleanStatus = status === 'Inactive' ? 'Inactive' : 'Active'

    let linkedUser = null
    let generatedPassword
    if (normalizedEmail) {
      const rawPassword =
        password?.trim() || crypto.randomBytes(5).toString('hex')
      if (!password?.trim()) {
        generatedPassword = rawPassword
      }
      const hashedPassword = await bcrypt.hash(rawPassword, 10)
      linkedUser = await User.create({
        fullName: name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        phone: cleanPhone,
        role: 'Doctor',
        designation: specialization.trim(),
        department: department.trim(),
        hospitalId: hospital.hospitalId,
        hospitalName: hospital.hospitalName,
        avatarUrl,
        status: cleanStatus,
      })
    }

    const created = await Doctor.create({
      userId: linkedUser?._id || null,
      name: name.trim(),
      email: normalizedEmail,
      phone: cleanPhone,
      avatarUrl,
      department: department.trim(),
      hospitalId: hospital.hospitalId,
      hospitalName: hospital.hospitalName,
      specialization: specialization.trim(),
      qualifications: qualifications?.trim() || 'MBBS',
      fee: Number(fee) >= 0 ? Number(fee) : 0,
      room: room?.trim() || '101',
      schedule: schedule?.trim() || 'Mon-Sat, 10-2 PM',
      status: cleanStatus,
    })

    return res.status(201).json({
      success: true,
      message: linkedUser
        ? 'Doctor & app login credential created successfully'
        : 'Doctor added successfully',
      doctor: formatDoctor(created),
      generatedPassword,
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateDoctor(req, res, next) {
  try {
    const doctor = await Doctor.findById(req.params.id)
    if (!doctor) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path)
      }
      return res.status(404).json({
        success: false,
        message: 'Doctor not found',
      })
    }
    if (
      req.user?.hospitalId &&
      doctor.hospitalId?.toString() !== req.user.hospitalId.toString()
    ) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path)
      }
      return res.status(403).json({
        success: false,
        message: 'You can only manage doctors in your assigned hospital',
      })
    }

    const {
      name,
      email,
      phone,
      department,
      hospitalId,
      specialization,
      qualifications,
      fee,
      room,
      schedule,
      status,
      removeAvatar,
    } = req.body

    if (!name?.trim() || !specialization?.trim() || !department?.trim()) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path)
      }
      return res.status(400).json({
        success: false,
        message: 'Doctor name, department, and specialization are required',
      })
    }

    const normalizedEmail =
      email !== undefined ? email.trim().toLowerCase() : doctor.email

    if (normalizedEmail && normalizedEmail !== doctor.email) {
      const duplicate = await User.findOne({
        email: normalizedEmail,
        ...(doctor.userId ? { _id: { $ne: doctor.userId } } : {}),
      })
      if (duplicate) {
        if (req.file && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path)
        }
        return res.status(409).json({
          success: false,
          message: `An account with email "${normalizedEmail}" already exists`,
        })
      }
    }

    if (hospitalId !== undefined) {
      const hospital = await resolveHospitalForWrite(req, hospitalId)
      doctor.hospitalId = hospital.hospitalId
      doctor.hospitalName = hospital.hospitalName
    }

    doctor.name = name.trim()
    doctor.email = normalizedEmail
    if (phone !== undefined) doctor.phone = phone.trim() || doctor.phone
    doctor.department = department.trim()
    doctor.specialization = specialization.trim()
    doctor.qualifications = qualifications?.trim() || 'MBBS'
    doctor.fee = Number(fee) >= 0 ? Number(fee) : 0
    doctor.room = room?.trim() || '101'
    doctor.schedule = schedule?.trim() || 'Mon-Sat, 10-2 PM'
    if (status === 'Active' || status === 'Inactive') {
      doctor.status = status
    }

    if (req.file) {
      deleteLocalUpload(doctor.avatarUrl)
      doctor.avatarUrl = `/uploads/profiles/${req.file.filename}`
    } else if (removeAvatar === 'true' || removeAvatar === true) {
      deleteLocalUpload(doctor.avatarUrl)
      doctor.avatarUrl = ''
    }

    await doctor.save()

    if (doctor.userId) {
      await User.findByIdAndUpdate(doctor.userId, {
        fullName: doctor.name,
        ...(doctor.email ? { email: doctor.email } : {}),
        phone: doctor.phone || '+91 98765 00000',
        department: doctor.department,
        designation: doctor.specialization,
        hospitalId: doctor.hospitalId,
        hospitalName: doctor.hospitalName,
        avatarUrl: doctor.avatarUrl,
        status: doctor.status,
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Doctor updated successfully',
      doctor: formatDoctor(doctor),
    })
  } catch (err) {
    return next(err)
  }
}

export async function toggleDoctorStatus(req, res, next) {
  try {
    const doctor = await Doctor.findById(req.params.id)
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found',
      })
    }

    doctor.status = doctor.status === 'Active' ? 'Inactive' : 'Active'
    await doctor.save()

    if (doctor.userId) {
      await User.findByIdAndUpdate(doctor.userId, { status: doctor.status })
    }

    return res.status(200).json({
      success: true,
      message: `Doctor marked as ${doctor.status}`,
      doctor: formatDoctor(doctor),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteDoctor(req, res, next) {
  try {
    const deleted = await Doctor.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found',
      })
    }

    deleteLocalUpload(deleted.avatarUrl)
    if (deleted.userId) {
      await User.findByIdAndDelete(deleted.userId)
    }

    return res.status(200).json({
      success: true,
      message: 'Doctor removed successfully',
    })
  } catch (err) {
    return next(err)
  }
}

function formatIsoDate(date) {
  return date.toISOString().slice(0, 10)
}

function buildWeekDays(mondayDate) {
  const labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  return labels.map((day, idx) => {
    const d = new Date(mondayDate)
    d.setDate(mondayDate.getDate() + idx)
    return { day, iso: formatIsoDate(d) }
  })
}

export async function getDoctorDashboard(req, res, next) {
  try {
    const doctorProfile = await Doctor.findOne({
      $or: [{ userId: req.user._id }, { email: req.user.email }],
    }).lean()

    const doctorName = doctorProfile?.name || req.user.fullName
    const escapedName = doctorName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const apptFilter =
      req.user.role === 'Admin'
        ? {}
        : { doctorName: { $regex: new RegExp(`^${escapedName}$`, 'i') } }

    const today = new Date()
    const todayStr = formatIsoDate(today)

    // Monday of this week
    const dayOfWeek = today.getDay() // 0 = Sun, 1 = Mon...
    const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    const thisMonday = new Date(today)
    thisMonday.setDate(today.getDate() + diffToMon)
    const lastMonday = new Date(thisMonday)
    lastMonday.setDate(thisMonday.getDate() - 7)

    const thisWeekDays = buildWeekDays(thisMonday)
    const lastWeekDays = buildWeekDays(lastMonday)

    const [appointments, recentReports] = await Promise.all([
      Appointment.find(apptFilter).sort({ createdAt: -1 }).lean(),
      LabReport.find({ status: 'Published' })
        .sort({ createdAt: -1 })
        .limit(3)
        .lean(),
    ])

    const todayAppointments = appointments.filter(
      (a) => a.date === todayStr && a.status !== 'Cancelled',
    ).length
    const pendingAppointments = appointments.filter(
      (a) => a.status === 'Scheduled',
    ).length
    const inProgressConsultations = appointments.filter(
      (a) => a.status === 'Checked In',
    ).length
    const completedToday = appointments.filter(
      (a) => a.date === todayStr && a.status === 'Completed',
    ).length

    const thisWeek = thisWeekDays.map(({ day, iso }) => ({
      day,
      count: appointments.filter(
        (a) => a.date === iso && a.status !== 'Cancelled',
      ).length,
    }))

    const lastWeek = lastWeekDays.map(({ day, iso }) => ({
      day,
      count: appointments.filter(
        (a) => a.date === iso && a.status !== 'Cancelled',
      ).length,
    }))

    const notifications = []
    for (const appt of appointments.slice(0, 3)) {
      notifications.push({
        type: 'appointment',
        title: `${appt.code} · ${appt.patientName}`,
        subtitle: `${appt.status} · ${appt.date} at ${appt.time}`,
      })
    }
    for (const report of recentReports.slice(0, 2)) {
      notifications.push({
        type: 'lab_report',
        title: `${report.testName} Published`,
        subtitle: `${report.patientName} · ${report.resultSummary}`,
      })
    }

    const activeAppt =
      appointments.find((a) => a.status === 'Checked In') ||
      appointments.find((a) => a.status === 'Scheduled') ||
      appointments[0] ||
      null

    return res.status(200).json({
      success: true,
      doctor: {
        name: doctorName,
        department: doctorProfile?.department || req.user.department || '',
        specialization:
          doctorProfile?.specialization || req.user.designation || '',
        qualifications: doctorProfile?.qualifications || 'MBBS, MD',
        fee: doctorProfile?.fee ?? 500,
        room: doctorProfile?.room || '101',
        schedule: doctorProfile?.schedule || 'Mon - Sat, 09AM - 05PM',
        avatarUrl: doctorProfile?.avatarUrl || req.user.avatarUrl || '',
      },
      kpis: {
        todayAppointments,
        pendingAppointments,
        inProgressConsultations,
        completedToday,
      },
      weeklyTrend: {
        thisWeek,
        lastWeek,
      },
      notifications,
      nextPatient: activeAppt
        ? {
            patientName: activeAppt.patientName,
            patientCode: activeAppt.code,
            phone: activeAppt.phone || '',
            department: activeAppt.department,
            appointmentTime: `${activeAppt.date}, ${activeAppt.time}`,
            type: activeAppt.type,
          }
        : null,
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateMyDoctorProfile(req, res, next) {
  try {
    const user = req.user
    const {
      name,
      email,
      phone,
      department,
      specialization,
      qualifications,
      fee,
      room,
      schedule,
    } = req.body

    const normalizedEmail = email?.trim().toLowerCase()
    if (normalizedEmail && normalizedEmail !== user.email) {
      const duplicate = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: user._id },
      })
      if (duplicate) {
        if (req.file && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path)
        }
        return res.status(409).json({
          success: false,
          message: 'Email address is already in use',
        })
      }
      user.email = normalizedEmail
    }

    if (name?.trim()) user.fullName = name.trim()
    if (phone?.trim()) user.phone = phone.trim()
    if (department?.trim()) user.department = department.trim()
    if (specialization?.trim()) user.designation = specialization.trim()

    if (req.file) {
      deleteLocalUpload(user.avatarUrl)
      user.avatarUrl = `/uploads/profiles/${req.file.filename}`
    }

    await user.save()

    const doctorProfile = await Doctor.findOne({
      $or: [{ userId: user._id }, { email: user.email }],
    })
    if (doctorProfile) {
      doctorProfile.name = user.fullName
      doctorProfile.email = user.email
      doctorProfile.phone = user.phone
      doctorProfile.department = user.department
      doctorProfile.avatarUrl = user.avatarUrl
      if (specialization?.trim()) {
        doctorProfile.specialization = specialization.trim()
      }
      if (qualifications?.trim()) {
        doctorProfile.qualifications = qualifications.trim()
      }
      if (fee !== undefined && fee !== '') {
        const parsedFee = Number(fee)
        if (!Number.isNaN(parsedFee) && parsedFee >= 0) {
          doctorProfile.fee = parsedFee
        }
      }
      if (room?.trim()) doctorProfile.room = room.trim()
      if (schedule?.trim()) doctorProfile.schedule = schedule.trim()
      await doctorProfile.save()
    }

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: user.toSafeObject(),
      doctor: doctorProfile ? formatDoctor(doctorProfile) : null,
    })
  } catch (err) {
    return next(err)
  }
}
