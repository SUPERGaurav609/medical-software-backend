import path from 'node:path'
import cors from 'cors'
import express from 'express'
import { env } from './config/env.js'
import { auditMiddleware } from './middlewares/auditMiddleware.js'
import apiRoutes from './routes/index.js'

export function createApp() {
  const app = express()

  app.use(
    cors({
      origin: env.corsOrigin.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  )
  app.use(express.json({ limit: '5mb' }))
  app.use(express.urlencoded({ extended: true }))

  // Serve uploaded files (profile images, reports, etc.)
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')))

  app.use('/api/v1', auditMiddleware, apiRoutes)

  // 404 handler
  app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' })
  })

  // Global error handler
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error(err)
    const statusCode = err.statusCode || 400
    res.status(statusCode).json({
      success: false,
      message: err.message || 'Internal server error',
    })
  })

  return app
}
