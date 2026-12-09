import { Router } from 'express'
import {
  changePassword,
  createAdmin,
  getMyAccount,
  login,
  registerPatient,
  updateMyAccount,
} from '../controllers/authController.js'
import { protect } from '../middlewares/authMiddleware.js'
import { uploadProfileAvatar } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.post('/admin/register', createAdmin)
router.post('/patient/register', registerPatient)
router.post('/login', login)
router.get('/me', protect, getMyAccount)
router.put('/me', protect, uploadProfileAvatar, updateMyAccount)
router.put('/change-password', protect, changePassword)

export default router
