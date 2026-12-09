import { Router } from 'express'
import {
  createLabTest,
  deleteLabTest,
  getLabTests,
  toggleLabTestStatus,
  updateLabTest,
} from '../controllers/labTestController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('lab-catalog'))

router.get('/', getLabTests)
router.post('/', createLabTest)
router.put('/:id', updateLabTest)
router.patch('/:id/status', toggleLabTestStatus)
router.delete('/:id', deleteLabTest)

export default router
