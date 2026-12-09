import { Router } from 'express'
import {
  createAppointment,
  deleteAppointment,
  getAppointments,
  updateAppointment,
  updateDoctorQueueStatus,
} from '../controllers/appointmentController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('appointments'))

router.get('/', getAppointments)
router.post('/', createAppointment)
router.put('/queue-status', updateDoctorQueueStatus)
router.put('/:id', updateAppointment)
router.delete('/:id', deleteAppointment)

export default router
