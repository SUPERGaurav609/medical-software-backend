import { Router } from 'express'
import {
  getAuditLogs,
  deleteAuditLog,
} from '../controllers/auditLogController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getAuditLogs)
router.delete('/:id', deleteAuditLog)

export default router
