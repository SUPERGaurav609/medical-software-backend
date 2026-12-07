import 'dotenv/config'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { connectDatabase } from '../src/config/db.js'
import { AuditLog } from '../src/models/AuditLog.js'
import { User } from '../src/models/User.js'

function parseArgs(argv) {
  const args = {}
  for (const item of argv) {
    if (!item.startsWith('--')) continue
    const eqIndex = item.indexOf('=')
    if (eqIndex === -1) continue
    const key = item.slice(2, eqIndex).trim()
    const value = item.slice(eqIndex + 1).trim()
    args[key] = value
  }
  return args
}

async function registerAdmin() {
  const args = parseArgs(process.argv.slice(2))
  const email = (args.email || process.env.ADMIN_EMAIL || 'admin@gmail.com')
    .trim()
    .toLowerCase()
  const password = args.password || process.env.ADMIN_PASSWORD || 'admin123'
  const fullName = args.name || process.env.ADMIN_NAME || 'Admin User'
  const phone = args.phone || process.env.ADMIN_PHONE || '+91 98765 00001'

  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters')
  }

  await connectDatabase()

  const hashedPassword = await bcrypt.hash(password, 10)
  const existing = await User.findOne({ email })

  if (existing) {
    existing.fullName = fullName
    existing.password = hashedPassword
    existing.phone = phone
    existing.role = 'Admin'
    existing.status = 'Active'
    await existing.save()
    console.log(`Admin updated: ${existing.email}`)
  } else {
    const created = await User.create({
      fullName,
      email,
      password: hashedPassword,
      phone,
      role: 'Admin',
      designation: 'Super Administrator',
      department: 'Administration',
      location: 'Bhuj, Gujarat, India',
      status: 'Active',
    })

    await AuditLog.create({
      eventType: 'USER_CREATED',
      actor: 'System Script',
      role: 'Admin',
      action: `Registered admin account (${created.email})`,
      module: 'Authentication',
      severity: 'Info',
      details: `Dynamic admin registration script created ${created.email}`,
    })

    console.log(`Admin registered: ${created.email}`)
  }

  await mongoose.disconnect()
}

registerAdmin().catch(async (err) => {
  console.error('Admin registration failed:', err.message)
  await mongoose.disconnect().catch(() => {})
  process.exit(1)
})
