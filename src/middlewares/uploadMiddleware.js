import fs from 'node:fs'
import path from 'node:path'
import multer from 'multer'

const profilesUploadDir = path.resolve(process.cwd(), 'uploads', 'profiles')
fs.mkdirSync(profilesUploadDir, { recursive: true })

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, profilesUploadDir)
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png'
    const userId = req.user?._id?.toString() ?? 'admin'
    cb(null, `profile-${userId}-${Date.now()}${ext}`)
  },
})

function imageFileFilter(_req, file, cb) {
  if (file.mimetype && file.mimetype.startsWith('image/')) {
    cb(null, true)
  } else {
    cb(new Error('Only image files are allowed for profile avatar'))
  }
}

export const uploadProfileAvatar = multer({
  storage,
  fileFilter: imageFileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
}).single('avatar')
