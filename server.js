import 'dotenv/config'
import { createApp } from './src/app.js'
import { connectDatabase } from './src/config/db.js'
import { env } from './src/config/env.js'
import { ensureDefaultAdmin } from './src/utils/seedAdmin.js'

async function startServer() {
  try {
    await connectDatabase()
    await ensureDefaultAdmin()

    const app = createApp()
    app.listen(env.port, () => {
      console.log(`Server running on http://localhost:${env.port}`)
    })
  } catch (err) {
    console.error('Failed to start server:', err.message)
    process.exit(1)
  }
}

startServer()
