import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      select: false,
    },
    phone: {
      type: String,
      default: '+91 98765 00001',
      trim: true,
    },
    role: {
      type: String,
      default: 'Admin',
      trim: true,
    },
    designation: {
      type: String,
      default: 'Super Administrator',
      trim: true,
    },
    department: {
      type: String,
      default: 'Administration',
      trim: true,
    },
    location: {
      type: String,
      default: 'Bhuj, Gujarat, India',
      trim: true,
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    twoFactorEnabled: {
      type: Boolean,
      default: true,
    },
    requirePasswordReset: {
      type: Boolean,
      default: false,
    },
    passwordUpdatedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive', 'Locked'],
      default: 'Active',
    },
    lastLogin: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
)

userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id,
    fullName: this.fullName,
    email: this.email,
    phone: this.phone,
    role: this.role,
    designation: this.designation,
    department: this.department,
    location: this.location,
    avatarUrl: this.avatarUrl,
    twoFactorEnabled: this.twoFactorEnabled,
    status: this.status,
    lastLogin: this.lastLogin,
    createdAt: this.createdAt,
  }
}

export const User = mongoose.model('User', userSchema)
