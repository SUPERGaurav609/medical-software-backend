import { Router } from 'express'
import {
  createDoctor,
  deleteDoctor,
  getDoctorDashboard,
  getDoctors,
  toggleDoctorStatus,
  updateDoctor,
  updateMyDoctorProfile,
} from '../controllers/doctorController.js'
import {
  protect,
  requireModulePermission,
  requireRole,
} from '../middlewares/authMiddleware.js'
import { uploadProfileAvatar } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get(
  '/me/dashboard',
  protect,
  requireRole('Doctor', 'Admin'),
  getDoctorDashboard,
)
router.put(
  '/me/profile',
  protect,
  requireRole('Doctor', 'Admin'),
  uploadProfileAvatar,
  updateMyDoctorProfile,
)

router.use(protect, requireModulePermission('doctors'))

router.get('/', getDoctors)
router.post('/', uploadProfileAvatar, createDoctor)
router.put('/:id', uploadProfileAvatar, updateDoctor)
router.patch('/:id/status', toggleDoctorStatus)
router.delete('/:id', deleteDoctor)

export default router
