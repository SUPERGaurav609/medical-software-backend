import mongoose from 'mongoose'

const doctorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    email: {
      type: String,
      default: '',
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    department: {
      type: String,
      required: true,
      trim: true,
    },
    hospitalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hospital',
      default: null,
    },
    hospitalName: {
      type: String,
      default: '',
      trim: true,
    },
    specialization: {
      type: String,
      required: true,
      trim: true,
    },
    qualifications: {
      type: String,
      default: 'MBBS',
      trim: true,
    },
    fee: {
      type: Number,
      default: 500,
      min: 0,
    },
    room: {
      type: String,
      default: '101',
      trim: true,
    },
    schedule: {
      type: String,
      default: 'Mon-Sat, 10-2 PM',
      trim: true,
    },
    status: {
      type: String,
      enum: ['Active', 'Inactive'],
      default: 'Active',
    },
    queueDelayMinutes: {
      type: Number,
      default: 0,
    },
    queueStatusReason: {
      type: String,
      default: '',
      trim: true,
    },
    queueDate: {
      type: String,
      default: '',
      trim: true,
    },
    queueUpdatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
)

export const Doctor = mongoose.model('Doctor', doctorSchema)
