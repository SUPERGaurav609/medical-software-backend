import { Router } from 'express'
import {
  createAppointment,
  deleteAppointment,
  getAppointments,
  updateAppointment,
} from '../controllers/appointmentController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getAppointments)
router.post('/', createAppointment)
router.put('/:id', updateAppointment)
router.delete('/:id', deleteAppointment)

export default router
