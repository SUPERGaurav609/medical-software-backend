import { Router } from 'express'
import {
  getLabReports,
  createLabReport,
  updateLabReport,
  deleteLabReport,
} from '../controllers/labReportController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getLabReports)
router.post('/', createLabReport)
router.put('/:id', updateLabReport)
router.delete('/:id', deleteLabReport)

export default router
