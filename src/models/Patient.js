import mongoose from 'mongoose'

const patientSchema = new mongoose.Schema(
  {
    uhid: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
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
    avatarUrl: {
      type: String,
      default: '',
    },
    age: {
      type: Number,
      default: 25,
      min: 0,
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other'],
      default: 'Male',
    },
    bloodGroup: {
      type: String,
      default: 'O+',
      trim: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    lastVisit: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
    totalVisits: {
      type: Number,
      default: 1,
      min: 0,
    },
    status: {
      type: String,
      enum: ['Active', 'Discharged'],
      default: 'Active',
    },
  },
  { timestamps: true },
)

export const Patient = mongoose.model('Patient', patientSchema)
