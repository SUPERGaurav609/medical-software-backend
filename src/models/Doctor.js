import mongoose from 'mongoose'

const doctorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    department: {
      type: String,
      required: true,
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
  },
  { timestamps: true },
)

export const Doctor = mongoose.model('Doctor', doctorSchema)
