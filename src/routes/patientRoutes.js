import { Router } from 'express'
import {
  createPatient,
  deletePatient,
  getMyPatientProfile,
  getPatients,
  updateMyPatientProfile,
  updatePatient,
} from '../controllers/patientController.js'
import {
  protect,
  requireModulePermission,
  requireRole,
} from '../middlewares/authMiddleware.js'
import { uploadProfileAvatar } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get('/me', protect, requireRole('Patient', 'Admin'), getMyPatientProfile)
router.put(
  '/me',
  protect,
  requireRole('Patient', 'Admin'),
  uploadProfileAvatar,
  updateMyPatientProfile,
)

router.use(protect, requireModulePermission('patients'))

router.get('/', getPatients)
router.post('/', uploadProfileAvatar, createPatient)
router.put('/:id', uploadProfileAvatar, updatePatient)
router.delete('/:id', deletePatient)

export default router
