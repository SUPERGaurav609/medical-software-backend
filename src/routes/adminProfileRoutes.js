import { Router } from 'express'
import {
  changeAdminPassword,
  getAdminProfile,
  updateAdminProfile,
} from '../controllers/adminProfileController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'
import { uploadProfileAvatar } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/profile', getAdminProfile)
router.put('/profile', uploadProfileAvatar, updateAdminProfile)
router.put('/change-password', changeAdminPassword)

export default router
