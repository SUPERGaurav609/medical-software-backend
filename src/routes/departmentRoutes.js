import { Router } from 'express'
import {
  createDepartment,
  deleteDepartment,
  getDepartments,
  toggleDepartmentStatus,
  updateDepartment,
} from '../controllers/departmentController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('departments'))

router.get('/', getDepartments)
router.post('/', createDepartment)
router.put('/:id', updateDepartment)
router.patch('/:id/status', toggleDepartmentStatus)
router.delete('/:id', deleteDepartment)

export default router
