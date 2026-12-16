import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import bcrypt from 'bcryptjs'
import { Patient } from '../models/Patient.js'
import { User } from '../models/User.js'

function deleteLocalUpload(avatarUrl) {
  if (!avatarUrl || !avatarUrl.startsWith('/uploads/')) return
  const relativePath = avatarUrl.replace(/^\/+/, '')
  const fullPath = path.resolve(process.cwd(), relativePath)
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath)
  }
}

function formatPatient(doc) {
  return {
    id: doc._id.toString(),
    userId: doc.userId ? doc.userId.toString() : '',
    uhid: doc.uhid,
    name: doc.name,
    email: doc.email || '',
    avatarUrl: doc.avatarUrl || '',
    age: doc.age,
    gender: doc.gender,
    bloodGroup: doc.bloodGroup,
    phone: doc.phone,
    lastVisit: doc.lastVisit,
    totalVisits: doc.totalVisits,
    status: doc.status,
    createdAt: doc.createdAt,
  }
}

async function generateUniqueUhid() {
  for (let i = 0; i < 10; i++) {
    const uhid = `PAT-${Math.floor(2000 + Math.random() * 8000)}`
    const exists = await Patient.findOne({ uhid })
    if (!exists) return uhid
  }
  return `PAT-${Date.now().toString().slice(-5)}`
}

export async function getPatients(req, res, next) {
  try {
    const filter = {}
    if (req.user?.role === 'Patient') {
      filter.$or = [{ userId: req.user._id }, { email: req.user.email }]
    }
    const docs = await Patient.find(filter).sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      patients: docs.map(formatPatient),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createPatient(req, res, next) {
  try {
    const { name, email, password, age, gender, bloodGroup, phone, status } =
      req.body
    if (!name?.trim()) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path)
      }
      return res.status(400).json({
        success: false,
        message: 'Patient name is required',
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

    const avatarUrl = req.file ? `/uploads/profiles/${req.file.filename}` : ''
    const cleanPhone = phone?.trim() || '+91 98250 00000'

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
        role: 'Patient',
        designation: 'Patient',
        department: 'OPD',
        avatarUrl,
        status: 'Active',
      })
    }

    const uhid = await generateUniqueUhid()
    const created = await Patient.create({
      userId: linkedUser?._id || null,
      uhid,
      name: name.trim(),
      email: normalizedEmail,
      avatarUrl,
      age: Number(age) >= 0 ? Number(age) : 25,
      gender: ['Male', 'Female', 'Other'].includes(gender) ? gender : 'Male',
      bloodGroup: bloodGroup?.trim() || 'O+',
      phone: cleanPhone,
      lastVisit: new Date().toISOString().slice(0, 10),
      totalVisits: 1,
      status: status === 'Discharged' ? 'Discharged' : 'Active',
    })

    return res.status(201).json({
      success: true,
      message: linkedUser
        ? 'Patient & app login credential created successfully'
        : 'Patient registered successfully',
      patient: formatPatient(created),
      generatedPassword,
    })
  } catch (err) {
    return next(err)
  }
}

export async function updatePatient(req, res, next) {
  try {
    const patient = await Patient.findById(req.params.id)
    if (!patient) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path)
      }
      return res.status(404).json({
        success: false,
        message: 'Patient not found',
      })
    }

    const {
      name,
      email,
      age,
      gender,
      bloodGroup,
      phone,
      status,
      removeAvatar,
    } = req.body
    if (!name?.trim()) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path)
      }
      return res.status(400).json({
        success: false,
        message: 'Patient name is required',
      })
    }

    const normalizedEmail =
      email !== undefined ? email.trim().toLowerCase() : patient.email
    if (normalizedEmail && normalizedEmail !== patient.email) {
      const duplicate = await User.findOne({
        email: normalizedEmail,
        ...(patient.userId ? { _id: { $ne: patient.userId } } : {}),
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

    patient.name = name.trim()
    patient.email = normalizedEmail
    patient.age = Number(age) >= 0 ? Number(age) : patient.age
    if (['Male', 'Female', 'Other'].includes(gender)) patient.gender = gender
    if (bloodGroup?.trim()) patient.bloodGroup = bloodGroup.trim()
    patient.phone = phone?.trim() || '+91 98250 00000'
    if (status === 'Active' || status === 'Discharged') patient.status = status

    if (req.file) {
      deleteLocalUpload(patient.avatarUrl)
      patient.avatarUrl = `/uploads/profiles/${req.file.filename}`
    } else if (removeAvatar === 'true' || removeAvatar === true) {
      deleteLocalUpload(patient.avatarUrl)
      patient.avatarUrl = ''
    }

    await patient.save()

    if (patient.userId) {
      await User.findByIdAndUpdate(patient.userId, {
        fullName: patient.name,
        ...(patient.email ? { email: patient.email } : {}),
        phone: patient.phone,
        avatarUrl: patient.avatarUrl,
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Patient updated successfully',
      patient: formatPatient(patient),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deletePatient(req, res, next) {
  try {
    const deleted = await Patient.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found',
      })
    }

    deleteLocalUpload(deleted.avatarUrl)
    if (deleted.userId) {
      await User.findByIdAndDelete(deleted.userId)
    }

    return res.status(200).json({
      success: true,
      message: 'Patient deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}

export async function getMyPatientProfile(req, res, next) {
  try {
    const patient = await Patient.findOne({
      $or: [{ userId: req.user._id }, { email: req.user.email }],
    })
    return res.status(200).json({
      success: true,
      user: req.user.toSafeObject(),
      patient: patient ? formatPatient(patient) : null,
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateMyPatientProfile(req, res, next) {
  try {
    const user = req.user
    const { name, email, phone, age, gender, bloodGroup } = req.body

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

    if (req.file) {
      deleteLocalUpload(user.avatarUrl)
      user.avatarUrl = `/uploads/profiles/${req.file.filename}`
    }

    await user.save()

    const patient = await Patient.findOne({
      $or: [{ userId: user._id }, { email: user.email }],
    })
    if (patient) {
      patient.name = user.fullName
      patient.email = user.email
      patient.phone = user.phone
      patient.avatarUrl = user.avatarUrl
      if (age !== undefined && age !== '') {
        const parsedAge = Number(age)
        if (!Number.isNaN(parsedAge) && parsedAge >= 0) {
          patient.age = parsedAge
        }
      }
      if (['Male', 'Female', 'Other'].includes(gender)) {
        patient.gender = gender
      }
      if (bloodGroup?.trim()) patient.bloodGroup = bloodGroup.trim()
      await patient.save()
    }

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: user.toSafeObject(),
      patient: patient ? formatPatient(patient) : null,
    })
  } catch (err) {
    return next(err)
  }
}
