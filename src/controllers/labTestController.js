import { LabTest } from '../models/LabTest.js'

function formatLabTest(doc) {
  return {
    id: doc._id.toString(),
    name: doc.name,
    code: doc.code,
    category: doc.category,
    price: doc.price,
    turnaround: doc.turnaround,
    sampleType: doc.sampleType,
    normalRange: doc.normalRange,
    status: doc.status,
    createdAt: doc.createdAt,
  }
}

export async function getLabTests(_req, res, next) {
  try {
    const docs = await LabTest.find().sort({ createdAt: -1 })
    return res.status(200).json({
      success: true,
      tests: docs.map(formatLabTest),
    })
  } catch (err) {
    return next(err)
  }
}

export async function createLabTest(req, res, next) {
  try {
    const {
      name,
      code,
      category,
      price,
      turnaround,
      sampleType,
      normalRange,
      status,
    } = req.body

    const trimmedName = name?.trim()
    const normalizedCode = code?.trim().toUpperCase()

    if (!trimmedName || !normalizedCode || !category?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Test name, code, and category are required',
      })
    }

    const existing = await LabTest.findOne({ code: normalizedCode })
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `Test code "${normalizedCode}" already exists`,
      })
    }

    const created = await LabTest.create({
      name: trimmedName,
      code: normalizedCode,
      category: category.trim(),
      price: Number(price) >= 0 ? Number(price) : 0,
      turnaround: turnaround?.trim() || '6 Hours',
      sampleType: sampleType?.trim() || 'Blood',
      normalRange: normalRange?.trim() || 'As per standard reference',
      status: status === 'Inactive' ? 'Inactive' : 'Active',
    })

    return res.status(201).json({
      success: true,
      message: 'Lab test added successfully',
      test: formatLabTest(created),
    })
  } catch (err) {
    return next(err)
  }
}

export async function updateLabTest(req, res, next) {
  try {
    const test = await LabTest.findById(req.params.id)
    if (!test) {
      return res.status(404).json({
        success: false,
        message: 'Lab test not found',
      })
    }

    const {
      name,
      code,
      category,
      price,
      turnaround,
      sampleType,
      normalRange,
      status,
    } = req.body

    const trimmedName = name?.trim()
    const normalizedCode = code?.trim().toUpperCase()

    if (!trimmedName || !normalizedCode || !category?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Test name, code, and category are required',
      })
    }

    if (normalizedCode !== test.code) {
      const duplicate = await LabTest.findOne({
        code: normalizedCode,
        _id: { $ne: req.params.id },
      })
      if (duplicate) {
        return res.status(409).json({
          success: false,
          message: `Test code "${normalizedCode}" already exists`,
        })
      }
    }

    test.name = trimmedName
    test.code = normalizedCode
    test.category = category.trim()
    test.price = Number(price) >= 0 ? Number(price) : 0
    test.turnaround = turnaround?.trim() || '6 Hours'
    test.sampleType = sampleType?.trim() || 'Blood'
    test.normalRange = normalRange?.trim() || 'As per standard reference'
    if (status === 'Active' || status === 'Inactive') {
      test.status = status
    }

    await test.save()

    return res.status(200).json({
      success: true,
      message: 'Lab test updated successfully',
      test: formatLabTest(test),
    })
  } catch (err) {
    return next(err)
  }
}

export async function toggleLabTestStatus(req, res, next) {
  try {
    const test = await LabTest.findById(req.params.id)
    if (!test) {
      return res.status(404).json({
        success: false,
        message: 'Lab test not found',
      })
    }

    test.status = test.status === 'Active' ? 'Inactive' : 'Active'
    await test.save()

    return res.status(200).json({
      success: true,
      message: `Lab test marked as ${test.status}`,
      test: formatLabTest(test),
    })
  } catch (err) {
    return next(err)
  }
}

export async function deleteLabTest(req, res, next) {
  try {
    const deleted = await LabTest.findByIdAndDelete(req.params.id)
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Lab test not found',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Lab test deleted successfully',
    })
  } catch (err) {
    return next(err)
  }
}
