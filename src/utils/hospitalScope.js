import { Hospital } from '../models/Hospital.js'

/**
 * Builds a MongoDB filter for hospital-scoped queries.
 * - If req.user has a hospitalId (Sub-Admin / hospital-scoped staff), always restrict to that hospital.
 * - If req.user is global Admin (no hospitalId) and passes ?hospitalId=..., filter by that hospital.
 */
export function buildHospitalFilter(req) {
  if (req.user?.hospitalId) {
    return { hospitalId: req.user.hospitalId }
  }
  const queryHospitalId = req.query?.hospitalId?.trim()
  if (queryHospitalId && queryHospitalId !== 'all') {
    return { hospitalId: queryHospitalId }
  }
  return {}
}

/**
 * Resolves { hospitalId, hospitalName } for create/update operations.
 * - Hospital-scoped users are always locked to their own hospital.
 * - Global Admins can assign a hospitalId from req.body.hospitalId (or leave null for global).
 */
export async function resolveHospitalForWrite(req, requestedHospitalId) {
  if (req.user?.hospitalId) {
    return {
      hospitalId: req.user.hospitalId,
      hospitalName: req.user.hospitalName || '',
    }
  }

  const targetId = requestedHospitalId?.trim?.() || requestedHospitalId
  if (!targetId) {
    return { hospitalId: null, hospitalName: '' }
  }

  const hospital = await Hospital.findById(targetId).lean()
  if (!hospital) {
    const err = new Error('Selected hospital not found')
    err.statusCode = 404
    throw err
  }

  return {
    hospitalId: hospital._id,
    hospitalName: hospital.name,
  }
}
