import { Router } from 'express'
import {
  getStaffCredentials,
  resetStaffPassword,
  toggleStaffLock,
  toggleStaffTwoFactor,
} from '../controllers/credentialsController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('credentials'))

router.get('/', getStaffCredentials)
router.post('/:id/reset-password', resetStaffPassword)
router.patch('/:id/two-factor', toggleStaffTwoFactor)
router.patch('/:id/lock', toggleStaffLock)

export default router
