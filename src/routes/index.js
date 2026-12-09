import { Router } from 'express'
import adminProfileRoutes from './adminProfileRoutes.js'
import appointmentRoutes from './appointmentRoutes.js'
import auditLogRoutes from './auditLogRoutes.js'
import authRoutes from './authRoutes.js'
import consultationRoutes from './consultationRoutes.js'
import credentialsRoutes from './credentialsRoutes.js'
import dashboardRoutes from './dashboardRoutes.js'
import departmentRoutes from './departmentRoutes.js'
import doctorRoutes from './doctorRoutes.js'
import hospitalRoutes from './hospitalRoutes.js'
import labReportRoutes from './labReportRoutes.js'
import labTestRoutes from './labTestRoutes.js'
import patientRoutes from './patientRoutes.js'
import prescriptionRoutes from './prescriptionRoutes.js'
import reportExportRoutes from './reportExportRoutes.js'
import roleRoutes from './roleRoutes.js'
import testOrderRoutes from './testOrderRoutes.js'
import userRoutes from './userRoutes.js'

const router = Router()

router.get('/health', (_req, res) => {
  res.json({ success: true, message: 'Bhuj Enterprises API is running' })
})

router.use('/auth', authRoutes)
router.use('/admin', adminProfileRoutes)
router.use('/dashboard', dashboardRoutes)
router.use('/hospitals', hospitalRoutes)
router.use('/departments', departmentRoutes)
router.use('/doctors', doctorRoutes)
router.use('/lab-tests', labTestRoutes)
router.use('/users', userRoutes)
router.use('/credentials', credentialsRoutes)
router.use('/roles', roleRoutes)
router.use('/appointments', appointmentRoutes)
router.use('/patients', patientRoutes)
router.use('/consultations', consultationRoutes)
router.use('/prescriptions', prescriptionRoutes)
router.use('/test-orders', testOrderRoutes)
router.use('/lab-reports', labReportRoutes)
router.use('/reports-export', reportExportRoutes)
router.use('/audit-logs', auditLogRoutes)

export default router
