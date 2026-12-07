import { Router } from 'express'
import {
  createConsultation,
  deleteConsultation,
  getConsultations,
  updateConsultation,
} from '../controllers/consultationController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getConsultations)
router.post('/', createConsultation)
router.put('/:id', updateConsultation)
router.delete('/:id', deleteConsultation)

export default router
