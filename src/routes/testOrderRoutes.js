import { Router } from 'express'
import {
  getTestOrders,
  createTestOrder,
  updateTestOrder,
  deleteTestOrder,
} from '../controllers/testOrderController.js'
import { protect, requireModulePermission } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireModulePermission('test-orders'))

router.get('/', getTestOrders)
router.post('/', createTestOrder)
router.put('/:id', updateTestOrder)
router.delete('/:id', deleteTestOrder)

export default router
