import mongoose from 'mongoose'

const appointmentSchema = new mongoose.Schema(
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
    phone: {
      type: String,
      default: '',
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
      required: true,
    },
    time: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ['OPD', 'Follow-up', 'Emergency'],
      default: 'OPD',
    },
    status: {
      type: String,
      enum: ['Scheduled', 'Checked In', 'Completed', 'Cancelled'],
      default: 'Scheduled',
    },
  },
  { timestamps: true },
)

export const Appointment = mongoose.model('Appointment', appointmentSchema)
