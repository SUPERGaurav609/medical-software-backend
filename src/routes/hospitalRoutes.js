import { Router } from 'express'
import {
  getHospitals,
  createHospital,
  updateHospital,
  deleteHospital,
} from '../controllers/hospitalController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('hospitals'))

router.get('/', getHospitals)
router.post('/', createHospital)
router.put('/:id', updateHospital)
router.delete('/:id', deleteHospital)

export default router
