export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 5000),
  databaseUrl: process.env.DATABASE_URL ?? '',
  jwtSecret: process.env.JWT_SECRET ?? '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  corsOrigin:
    process.env.CORS_ORIGIN ??
    'http://localhost:5173,https://medical-software-frontend.vercel.app',
  uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
}
