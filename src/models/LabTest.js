import mongoose from 'mongoose'

const labTestSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      default: 0,
      min: 0,
    },
    turnaround: {
      type: String,
      default: '6 Hours',
      trim: true,
    },
    sampleType: {
      type: String,
      default: 'Blood',
      trim: true,
    },
    normalRange: {
      type: String,
      default: 'As per standard reference',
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

export const LabTest = mongoose.model('LabTest', labTestSchema)
