import { Router } from 'express'
import {
  getExports,
  generateExport,
  getExportById,
  deleteExport,
} from '../controllers/reportExportController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getExports)
router.post('/', generateExport)
router.get('/:id', getExportById)
router.delete('/:id', deleteExport)

export default router
