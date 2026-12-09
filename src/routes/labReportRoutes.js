import { Router } from 'express'
import {
  getLabReports,
  createLabReport,
  updateLabReport,
  deleteLabReport,
} from '../controllers/labReportController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('lab-reports'))

router.get('/', getLabReports)
router.post('/', createLabReport)
router.put('/:id', updateLabReport)
router.delete('/:id', deleteLabReport)

export default router
