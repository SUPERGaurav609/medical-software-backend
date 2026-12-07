import mongoose from 'mongoose'

const parameterSchema = new mongoose.Schema(
  {
    parameter: { type: String, required: true, trim: true },
    result: { type: String, required: true, trim: true },
    normalRange: { type: String, required: true, trim: true },
  },
  { _id: false }
)

const labReportSchema = new mongoose.Schema(
  {
    reportCode: {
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
    technician: {
      type: String,
      required: [true, 'Technician name is required'],
      trim: true,
    },
    publishedDate: {
      type: String,
      required: true,
      trim: true,
    },
    resultSummary: {
      type: String,
      enum: ['Normal', 'Abnormal', 'Pending'],
      default: 'Pending',
    },
    status: {
      type: String,
      enum: ['Draft', 'Published'],
      default: 'Draft',
    },
    findings: {
      type: String,
      default: '',
      trim: true,
    },
    fileName: {
      type: String,
      default: '',
      trim: true,
    },
    parameters: {
      type: [parameterSchema],
      default: [],
    },
  },
  { timestamps: true }
)

export const LabReport = mongoose.model('LabReport', labReportSchema)
