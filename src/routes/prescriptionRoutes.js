import { Router } from 'express'
import {
  getPrescriptions,
  createPrescription,
  updatePrescription,
  deletePrescription,
} from '../controllers/prescriptionController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('prescriptions'))

router.get('/', getPrescriptions)
router.post('/', createPrescription)
router.put('/:id', updatePrescription)
router.delete('/:id', deletePrescription)

export default router
