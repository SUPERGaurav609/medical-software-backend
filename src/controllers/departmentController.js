import { Department } from '../models/Department.js'

function formatDepartment(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    code: doc.code,
    description: doc.description,
    status: doc.status,
    createdAt: doc.createdAt,
  }
}

export async function getDepartments(_req, res, next) {
  try {
    const docs = await Department.find().sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      departments: docs.map(formatDepartment),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createDepartment(req, res, next) {
  try {
    const { name, code, description, status } = req.body
    const trimmedName = name?.trim()
    const normalizedCode = code?.trim().toUpperCase()

    if (!trimmedName || !normalizedCode) {
      return res.status(400).json({
        success: false,
        message: 'Department name and code are required',
      })
    }

    const existing = await Department.findOne({ code: normalizedCode })
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Department code "${normalizedCode}" already exists`,
      })
    }

    const created = await Department.create({
      name: trimmedName,
      code: normalizedCode,
      description: description?.trim() || `${trimmedName} Department`,
      status: status === 'Inactive' ? 'Inactive' : 'Active',
    })

    return res.status(201).json({
      success: true,
      message: 'Department created successfully',
      department: formatDepartment(created),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateDepartment(req, res, next) {
  try {
    const { id } = req.params
    const { name, code, description, status } = req.body

    const dept = await Department.findById(id)
    if (!dept) {
      return res.status(404).json({
        success: false,
        message: 'Department not found',
      })
    }

    const trimmedName = name?.trim()
    const normalizedCode = code?.trim().toUpperCase()

    if (!trimmedName || !normalizedCode) {
      return res.status(400).json({
        success: false,
        message: 'Department name and code are required',
      })
    }

    if (normalizedCode !== dept.code) {
      const duplicate = await Department.findOne({
        code: normalizedCode,
        _id: { $ne: id },
      })
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Department code "${normalizedCode}" already exists`,
        })
      }
    }

    dept.name = trimmedName
    dept.code = normalizedCode
    dept.description = description?.trim() || `${trimmedName} Department`
    if (status === 'Active' || status === 'Inactive') {
      dept.status = status
    }

    await dept.save()

    return res.status(200).json({
      success: true,
      message: 'Department updated successfully',
      department: formatDepartment(dept),
    })
  } catch (err) {
    return next(err)
  }
}

export async function toggleDepartmentStatus(req, res, next) {
  try {
    const dept = await Department.findById(req.params.id)
    if (!dept) {
      return res.status(404).json({
        success: false,
        message: 'Department not found',
      })
    }

    dept.status = dept.status === 'Active' ? 'Inactive' : 'Active'
    await dept.save()

    return res.status(200).json({
      success: true,
      message: `Department marked as ${dept.status}`,
      department: formatDepartment(dept),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteDepartment(req, res, next) {
  try {
    const deleted = await Department.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Department not found',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Department deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
