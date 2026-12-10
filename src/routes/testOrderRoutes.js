import { Router } from 'express'
import {
  getAvailableLabs,
  getTestOrders,
  createTestOrder,
  updateTestOrder,
  deleteTestOrder,
} from '../controllers/testOrderController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('test-orders'))

router.get('/labs', getAvailableLabs)
router.get('/', getTestOrders)
router.post('/', createTestOrder)
router.put('/:id', updateTestOrder)
router.delete('/:id', deleteTestOrder)

export default router
