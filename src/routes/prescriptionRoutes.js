import { Router } from 'express'
import {
  getPrescriptions,
  createPrescription,
  updatePrescription,
  deletePrescription,
} from '../controllers/prescriptionController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getPrescriptions)
router.post('/', createPrescription)
router.put('/:id', updatePrescription)
router.delete('/:id', deletePrescription)

export default router
