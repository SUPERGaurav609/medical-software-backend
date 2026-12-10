import path from 'node:path'
import cors from 'cors'
import express from 'express'
import { env } from './config/env.js'
import { auditMiddleware } from './middlewares/auditMiddleware.js'
import apiRoutes from './routes/index.js'

export function createApp() {
  const app = express()

  const configuredOrigins = env.corsOrigin
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean)
  const allowedOrigins = new Set([
    ...configuredOrigins,
    'https://medical-software-frontend.vercel.app',
    'http://localhost:5173',
  ])

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true)
        const normalized = origin.replace(/\/+$/, '')
        if (
          allowedOrigins.has('*') ||
          allowedOrigins.has(normalized) ||
          normalized.endsWith('.vercel.app')
        ) {
          return callback(null, true)
        }
        return callback(new Error(`CORS blocked for origin: ${origin}`))
      },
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
