import mongoose from 'mongoose'
import { env } from './env.js'

export async function connectDatabase() {
  if (!env.databaseUrl) {
    throw new Error('DATABASE_URL is not configured in .env')
  }
  await mongoose.connect(env.databaseUrl)
  console.log('MongoDB connected:', mongoose.connection.name)
}
