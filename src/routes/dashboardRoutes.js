import { Router } from 'express'
import { getDashboardSummary } from '../controllers/dashboardController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('dashboard'))
router.get('/', getDashboardSummary)

export default router
