import { Router } from 'express'
import {
  getExports,
  generateExport,
  getExportById,
  deleteExport,
} from '../controllers/reportExportController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('reports'))

router.get('/', getExports)
router.post('/', generateExport)
router.get('/:id', getExportById)
router.delete('/:id', deleteExport)

export default router
