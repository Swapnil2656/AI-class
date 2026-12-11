import mongoose from 'mongoose';
import { LEAD_SOURCES, LEAD_STATUSES } from '../utils/constants.js';

const { Schema } = mongoose;

// Notes are embedded: few per lead and always read with it (architecture §4.3).
const noteSchema = new Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    // Null for the message of a website enquiry, which no user wrote (Task 07).
    author: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const leadSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    contact: { type: Schema.Types.ObjectId, ref: 'Contact', default: null },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    status: { type: String, enum: LEAD_STATUSES, default: 'New' },
    // Needed for the dashboard revenue pipeline (decisions.md A-06).
    estimatedValue: { type: Number, required: true, min: 0 },
    source: { type: String, enum: LEAD_SOURCES, default: 'manual' },
    notes: { type: [noteSchema], default: [] },
    nextFollowUpAt: { type: Date, default: null },
    convertedAt: { type: Date, default: null },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

// convertedAt drives conversion metrics, so it always follows the status.
leadSchema.pre('validate', async function () {
  if (!this.isModified('status')) return;
  if (this.status === 'Converted') this.convertedAt ??= new Date();
  else this.convertedAt = null;
});

leadSchema.index({ assignedTo: 1, status: 1 });
leadSchema.index({ company: 1 });
leadSchema.index({ createdAt: -1 });

export const Lead = mongoose.model('Lead', leadSchema);
