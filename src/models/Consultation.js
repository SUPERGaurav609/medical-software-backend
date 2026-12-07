import mongoose from 'mongoose'

const consultationSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    patientName: {
      type: String,
      required: true,
      trim: true,
    },
    doctorName: {
      type: String,
      required: true,
      trim: true,
    },
    department: {
      type: String,
      required: true,
      trim: true,
    },
    date: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
    diagnosis: {
      type: String,
      required: true,
      trim: true,
    },
    vitals: {
      type: String,
      default: '',
      trim: true,
    },
    notes: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: ['Completed', 'Follow-up Due'],
      default: 'Completed',
    },
  },
  { timestamps: true },
)

export const Consultation = mongoose.model('Consultation', consultationSchema)
