import { Router } from 'express'
import {
  createPatient,
  deletePatient,
  getPatients,
  updatePatient,
} from '../controllers/patientController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getPatients)
router.post('/', createPatient)
router.put('/:id', updatePatient)
router.delete('/:id', deletePatient)

export default router
