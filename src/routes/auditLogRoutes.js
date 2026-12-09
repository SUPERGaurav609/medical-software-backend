import { Router } from 'express'
import {
  getAuditLogs,
  deleteAuditLog,
} from '../controllers/auditLogController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('audit-logs'))

router.get('/', getAuditLogs)
router.delete('/:id', deleteAuditLog)

export default router
