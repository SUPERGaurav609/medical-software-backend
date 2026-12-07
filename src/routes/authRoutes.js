import { Router } from 'express'
import { createAdmin, login } from '../controllers/authController.js'

const router = Router()

router.post('/admin/register', createAdmin)
router.post('/login', login)

export default router
