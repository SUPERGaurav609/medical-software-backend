import { Router } from 'express'
import {
  getTestOrders,
  createTestOrder,
  updateTestOrder,
  deleteTestOrder,
} from '../controllers/testOrderController.js'
import { protect, requireRole } from '../middlewares/authMiddleware.js'

const router = Router()

router.use(protect, requireRole('Admin'))

router.get('/', getTestOrders)
router.post('/', createTestOrder)
router.put('/:id', updateTestOrder)
router.delete('/:id', deleteTestOrder)

export default router
