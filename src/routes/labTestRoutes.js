import { Router } from 'express'
import {
  createLabTest,
  deleteLabTest,
  getLabTests,
  toggleLabTestStatus,
  updateLabTest,
} from '../controllers/labTestController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getLabTests)
router.post('/', createLabTest)
router.put('/:id', updateLabTest)
router.patch('/:id/status', toggleLabTestStatus)
router.delete('/:id', deleteLabTest)

export default router
