import { Router } from 'express'
import { getDashboardSummary } from '../controllers/dashboardController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))
router.get('/', getDashboardSummary)

export default router
