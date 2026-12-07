import mongoose from 'mongoose'

const reportExportSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    reportType: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
    },
    format: {
      type: String,
      enum: ['CSV', 'JSON'],
      required: true,
    },
    fromDate: {
      type: String,
      required: true,
      trim: true,
    },
    toDate: {
      type: String,
      required: true,
      trim: true,
    },
    recordCount: {
      type: Number,
      default: 0,
    },
    generatedBy: {
      type: String,
      required: true,
      trim: true,
    },
    size: {
      type: String,
      required: true,
      trim: true,
    },
    columns: {
      type: [String],
      default: [],
    },
    records: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    content: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
)

export const ReportExport = mongoose.model('ReportExport', reportExportSchema)
