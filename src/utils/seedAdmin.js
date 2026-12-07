import bcrypt from 'bcryptjs'
import { User } from '../models/User.js'

export async function ensureDefaultAdmin() {
  const existingAdmin = await User.findOne({ role: 'Admin' })
  if (existingAdmin) return

  const hashedPassword = await bcrypt.hash('admin123', 10)
  await User.create({
    fullName: 'Admin User',
    email: 'admin@gmail.com',
    password: hashedPassword,
    phone: '+91 98765 00001',
    role: 'Admin',
    designation: 'Super Administrator',
    department: 'Administration',
    location: 'Bhuj, Gujarat, India',
    status: 'Active',
  })
  console.log('Default Admin seeded: admin@gmail.com / admin123')
}
