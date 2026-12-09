import { Router } from 'express'
import {
  createConsultation,
  deleteConsultation,
  getConsultations,
  updateConsultation,
} from '../controllers/consultationController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('consultations'))

router.get('/', getConsultations)
router.post('/', createConsultation)
router.put('/:id', updateConsultation)
router.delete('/:id', deleteConsultation)

export default router
