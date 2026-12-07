import { Router } from 'express'
import {
  createDoctor,
  deleteDoctor,
  getDoctors,
  toggleDoctorStatus,
  updateDoctor,
} from '../controllers/doctorController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getDoctors)
router.post('/', createDoctor)
router.put('/:id', updateDoctor)
router.patch('/:id/status', toggleDoctorStatus)
router.delete('/:id', deleteDoctor)

export default router
