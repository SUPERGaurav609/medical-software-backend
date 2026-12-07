import { Router } from 'express'
import {
  createUser,
  deleteUser,
  getUsers,
  toggleUserStatus,
  updateUser,
} from '../controllers/userController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getUsers)
router.post('/', createUser)
router.put('/:id', updateUser)
router.patch('/:id/status', toggleUserStatus)
router.delete('/:id', deleteUser)

export default router
