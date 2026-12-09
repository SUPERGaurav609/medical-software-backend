import { Router } from 'express'
import {
  createUser,
  deleteUser,
  getUsers,
  toggleUserStatus,
  updateUser,
} from '../controllers/userController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'
import { uploadProfileAvatar } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('users'))

router.get('/', getUsers)
router.post('/', uploadProfileAvatar, createUser)
router.put('/:id', uploadProfileAvatar, updateUser)
router.patch('/:id/status', toggleUserStatus)
router.delete('/:id', deleteUser)

export default router
