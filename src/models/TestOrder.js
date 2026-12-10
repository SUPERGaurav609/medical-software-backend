import mongoose from 'mongoose'

const testOrderSchema = new mongoose.Schema(
  {
    orderCode: {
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
    testName: {
      type: String,
      required: [true, 'Lab test name is required'],
      trim: true,
    },
    doctorName: {
      type: String,
      required: [true, 'Doctor name is required'],
      trim: true,
    },
    labId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    labName: {
      type: String,
      default: '',
      trim: true,
    },
    orderDate: {
      type: String,
      required: true,
      trim: true,
    },
    priority: {
      type: String,
      enum: ['Normal', 'Urgent', 'Stat'],
      default: 'Normal',
    },
    status: {
      type: String,
      enum: [
        'Requested',
        'Accepted',
        'Sample Collected',
        'Processing',
        'Completed',
        'Published',
      ],
      default: 'Requested',
    },
  },
  { timestamps: true }
)

export const TestOrder = mongoose.model('TestOrder', testOrderSchema)
