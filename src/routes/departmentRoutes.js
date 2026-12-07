import { Router } from 'express'
import {
  createDepartment,
  deleteDepartment,
  getDepartments,
  toggleDepartmentStatus,
  updateDepartment,
} from '../controllers/departmentController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getDepartments)
router.post('/', createDepartment)
router.put('/:id', updateDepartment)
router.patch('/:id/status', toggleDepartmentStatus)
router.delete('/:id', deleteDepartment)

export default router
