import { Doctor } from '../models/Doctor.js'

function formatDoctor(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    department: doc.department,
    specialization: doc.specialization,
    qualifications: doc.qualifications,
    fee: doc.fee,
    room: doc.room,
    schedule: doc.schedule,
    status: doc.status,
    createdAt: doc.createdAt,
  }
}

export async function getDoctors(_req, res, next) {
  try {
    const docs = await Doctor.find().sort({ createdAt: -1 })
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
      department,
      specialization,
      qualifications,
      fee,
      room,
      schedule,
      status,
    } = req.body

    if (!name?.trim() || !specialization?.trim() || !department?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Doctor name, department, and specialization are required',
      })
    }

    const created = await Doctor.create({
      name: name.trim(),
      department: department.trim(),
      specialization: specialization.trim(),
      qualifications: qualifications?.trim() || 'MBBS',
      fee: Number(fee) >= 0 ? Number(fee) : 0,
      room: room?.trim() || '101',
      schedule: schedule?.trim() || 'Mon-Sat, 10-2 PM',
      status: status === 'Inactive' ? 'Inactive' : 'Active',
    })

    return res.status(201).json({
      success: true,
      message: 'Doctor added successfully',
      doctor: formatDoctor(created),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateDoctor(req, res, next) {
  try {
    const doctor = await Doctor.findById(req.params.id)
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found',
      })
    }

    const {
      name,
      department,
      specialization,
      qualifications,
      fee,
      room,
      schedule,
      status,
    } = req.body

    if (!name?.trim() || !specialization?.trim() || !department?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Doctor name, department, and specialization are required',
      })
    }

    doctor.name = name.trim()
    doctor.department = department.trim()
    doctor.specialization = specialization.trim()
    doctor.qualifications = qualifications?.trim() || 'MBBS'
    doctor.fee = Number(fee) >= 0 ? Number(fee) : 0
    doctor.room = room?.trim() || '101'
    doctor.schedule = schedule?.trim() || 'Mon-Sat, 10-2 PM'
    if (status === 'Active' || status === 'Inactive') {
      doctor.status = status
    }

    await doctor.save()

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

    return res.status(200).json({
      success: true,
      message: 'Doctor removed successfully',
    })
  } catch (err) {
    return next(err)
  }
}
