import { Patient } from '../models/Patient.js'

function formatPatient(doc) {
  return {
    id: doc._id.toString(),
    uhid: doc.uhid,
    name: doc.name,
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

export async function getPatients(_req, res, next) {
  try {
    const docs = await Patient.find().sort({ createdAt: -1 })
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
    const { name, age, gender, bloodGroup, phone, status } = req.body
    if (!name?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Patient name is required',
      })
    }

    const uhid = await generateUniqueUhid()
    const created = await Patient.create({
      uhid,
      name: name.trim(),
      age: Number(age) >= 0 ? Number(age) : 25,
      gender: ['Male', 'Female', 'Other'].includes(gender) ? gender : 'Male',
      bloodGroup: bloodGroup?.trim() || 'O+',
      phone: phone?.trim() || '+91 98250 00000',
      lastVisit: new Date().toISOString().slice(0, 10),
      totalVisits: 1,
      status: status === 'Discharged' ? 'Discharged' : 'Active',
    })

    return res.status(201).json({
      success: true,
      message: 'Patient registered successfully',
      patient: formatPatient(created),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updatePatient(req, res, next) {
  try {
    const patient = await Patient.findById(req.params.id)
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found',
      })
    }

    const { name, age, gender, bloodGroup, phone, status } = req.body
    if (!name?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Patient name is required',
      })
    }

    patient.name = name.trim()
    patient.age = Number(age) >= 0 ? Number(age) : patient.age
    if (['Male', 'Female', 'Other'].includes(gender)) patient.gender = gender
    if (bloodGroup?.trim()) patient.bloodGroup = bloodGroup.trim()
    patient.phone = phone?.trim() || '+91 98250 00000'
    if (status === 'Active' || status === 'Discharged') patient.status = status

    await patient.save()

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

    return res.status(200).json({
      success: true,
      message: 'Patient deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
