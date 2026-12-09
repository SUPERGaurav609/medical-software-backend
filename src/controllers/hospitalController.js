import { Doctor } from '../models/Doctor.js'
import { Hospital } from '../models/Hospital.js'
import { User } from '../models/User.js'

function formatHospital(doc, doctorsCount = 0, usersCount = 0, subAdminsCount = 0) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    code: doc.code,
    city: doc.city,
    address: doc.address,
    phone: doc.phone,
    email: doc.email,
    status: doc.status,
    doctorsCount,
    usersCount,
    subAdminsCount,
    createdAt: doc.createdAt,
  }
}

async function generateUniqueCode() {
  for (let i = 0; i < 10; i++) {
    const code = `HSP-${Math.floor(1000 + Math.random() * 9000)}`
    const exists = await Hospital.findOne({ code })
    if (!exists) return code
  }
  return `HSP-${Date.now().toString().slice(-5)}`
}

export async function getHospitals(req, res, next) {
  try {
    const filter = req.user?.hospitalId ? { _id: req.user.hospitalId } : {}
    const [hospitals, doctorAgg, userAgg] = await Promise.all([
      Hospital.find(filter).sort({ createdAt: -1 }),
      Doctor.aggregate([
        { $match: { hospitalId: { $ne: null } } },
        { $group: { _id: '$hospitalId', count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: { hospitalId: { $ne: null } } },
        {
          $group: {
            _id: '$hospitalId',
            total: { $sum: 1 },
            subAdmins: {
              $sum: {
                $cond: [{ $eq: ['$role', 'Sub Admin'] }, 1, 0],
              },
            },
          },
        },
      ]),
    ])

    const docMap = new Map(
      doctorAgg.map((d) => [d._id.toString(), d.count])
    )
    const userMap = new Map(
      userAgg.map((u) => [
        u._id.toString(),
        { total: u.total, subAdmins: u.subAdmins },
      ])
    )

    return res.status(200).json({
      success: true,
      hospitals: hospitals.map((h) => {
        const key = h._id.toString()
        const u = userMap.get(key) || { total: 0, subAdmins: 0 }
        return formatHospital(
          h,
          docMap.get(key) || 0,
          u.total,
          u.subAdmins
        )
      }),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createHospital(req, res, next) {
  try {
    const { name, code, city, address, phone, email, status } = req.body
    if (!name?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Hospital name is required',
      })
    }

    const finalCode = code?.trim()
      ? code.trim().toUpperCase()
      : await generateUniqueCode()

    const existingCode = await Hospital.findOne({ code: finalCode })
    if (existingCode) {
      return res.status(409).json({
        success: false,
        message: `Hospital code "${finalCode}" already exists`,
      })
    }

    const created = await Hospital.create({
      name: name.trim(),
      code: finalCode,
      city: city?.trim() || '',
      address: address?.trim() || '',
      phone: phone?.trim() || '',
      email: email?.trim()?.toLowerCase() || '',
      status: status === 'Inactive' ? 'Inactive' : 'Active',
      createdBy: req.user?._id || null,
    })

    return res.status(201).json({
      success: true,
      hospital: formatHospital(created, 0, 0, 0),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateHospital(req, res, next) {
  try {
    const { id } = req.params
    const existing = await Hospital.findById(id)
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: 'Hospital not found',
      })
    }

    const { name, code, city, address, phone, email, status } = req.body
    if (name !== undefined) {
      if (!name.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Hospital name cannot be empty',
        })
      }
      existing.name = name.trim()
    }

    if (code !== undefined && code.trim()) {
      const normalized = code.trim().toUpperCase()
      const duplicate = await Hospital.findOne({
        code: normalized,
        _id: { $ne: id },
      })
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Hospital code "${normalized}" already exists`,
        })
      }
      existing.code = normalized
    }

    if (city !== undefined) existing.city = city.trim()
    if (address !== undefined) existing.address = address.trim()
    if (phone !== undefined) existing.phone = phone.trim()
    if (email !== undefined) existing.email = email.trim().toLowerCase()
    if (status === 'Active' || status === 'Inactive') {
      existing.status = status
    }

    await existing.save()

    // Keep hospitalName synced on Doctors and Users
    await Promise.all([
      Doctor.updateMany(
        { hospitalId: existing._id },
        { $set: { hospitalName: existing.name } }
      ),
      User.updateMany(
        { hospitalId: existing._id },
        { $set: { hospitalName: existing.name } }
      ),
    ])

    const [doctorsCount, usersCount, subAdminsCount] = await Promise.all([
      Doctor.countDocuments({ hospitalId: existing._id }),
      User.countDocuments({ hospitalId: existing._id }),
      User.countDocuments({ hospitalId: existing._id, role: 'Sub Admin' }),
    ])

    return res.status(200).json({
      success: true,
      hospital: formatHospital(
        existing,
        doctorsCount,
        usersCount,
        subAdminsCount
      ),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteHospital(req, res, next) {
  try {
    const { id } = req.params
    const deleted = await Hospital.findByIdAndDelete(id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Hospital not found',
      })
    }

    await Promise.all([
      Doctor.updateMany(
        { hospitalId: deleted._id },
        { $set: { hospitalId: null, hospitalName: '' } }
      ),
      User.updateMany(
        { hospitalId: deleted._id },
        { $set: { hospitalId: null, hospitalName: '' } }
      ),
    ])

    return res.status(200).json({
      success: true,
      message: 'Hospital deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
