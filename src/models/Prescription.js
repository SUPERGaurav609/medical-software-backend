import mongoose from 'mongoose'

const medicineItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    dosage: { type: String, required: true, trim: true },
    duration: { type: String, required: true, trim: true },
  },
  { _id: false }
)

const prescriptionSchema = new mongoose.Schema(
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
      required: [true, 'Patient name is required'],
      trim: true,
    },
    doctorName: {
      type: String,
      required: [true, 'Doctor name is required'],
      trim: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
    },
    medicines: {
      type: [medicineItemSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one medicine is required',
      },
    },
    status: {
      type: String,
      enum: ['Pending', 'Dispensed'],
      default: 'Pending',
    },
  },
  { timestamps: true }
)

export const Prescription = mongoose.model('Prescription', prescriptionSchema)
