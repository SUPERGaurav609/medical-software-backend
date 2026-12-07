import { Router } from 'express'
import {
  createRole,
  deleteRole,
  getRoles,
  updateRole,
  updateRolePermissions,
} from '../controllers/roleController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getRoles)
router.post('/', createRole)
router.put('/:id', updateRole)
router.put('/:id/permissions', updateRolePermissions)
router.delete('/:id', deleteRole)

export default router
