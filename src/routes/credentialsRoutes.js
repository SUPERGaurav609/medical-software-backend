import { Router } from 'express'
import {
  getStaffCredentials,
  resetStaffPassword,
  toggleStaffLock,
  toggleStaffTwoFactor,
} from '../controllers/credentialsController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getStaffCredentials)
router.post('/:id/reset-password', resetStaffPassword)
router.patch('/:id/two-factor', toggleStaffTwoFactor)
router.patch('/:id/lock', toggleStaffLock)

export default router
