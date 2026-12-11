import mongoose from 'mongoose';
import {
  COMPANY_SIZE_THRESHOLDS,
  COMPANY_SIZES,
  COMPANY_STATUSES,
  INTENT_LEVELS,
  MAX_INTENT_SCORE,
} from '../utils/constants.js';
import { normalizeDomain } from '../utils/domain.js';

const { Schema } = mongoose;

/** Small < 50, Medium 50–249, Large ≥ 250 employees (decisions.md A-02). */
export function sizeForEmployeeCount(count) {
  if (count >= COMPANY_SIZE_THRESHOLDS.LARGE_MIN) return 'Large';
  if (count >= COMPANY_SIZE_THRESHOLDS.MEDIUM_MIN) return 'Medium';
  return 'Small';
}

const companySchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    website: { type: String, required: true, trim: true, maxlength: 300 },
    // Derived from website; used to match tracked visitors to companies (Task 07).
    domain: { type: String, required: true, lowercase: true, trim: true },
    industry: { type: String, required: true, trim: true, maxlength: 100 },
    location: { type: String, required: true, trim: true, maxlength: 100 },
    employeeCount: { type: Number, required: true, min: 0, validate: Number.isInteger },
    annualRevenue: { type: Number, required: true, min: 0 },
    // Derived from employeeCount so the two never disagree.
    size: { type: String, enum: COMPANY_SIZES },
    status: { type: String, enum: COMPANY_STATUSES, default: 'Prospect' },
    // Cached result of the activities collection, written only by the scoring service (Task 08).
    intentScore: { type: Number, default: 0, min: 0, max: MAX_INTENT_SCORE },
    intentLevel: { type: String, enum: INTENT_LEVELS, default: 'Low' },
    intentBreakdown: { type: Schema.Types.Mixed, default: () => ({}) },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    lastActivityAt: { type: Date, default: null },
    // "Delete" archives the company so its history stays intact.
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false, toJSON: { versionKey: false } },
);

companySchema.pre('validate', async function () {
  if (this.isModified('website') || !this.domain) {
    const domain = normalizeDomain(this.website);
    if (domain) this.domain = domain;
    else if (this.website) this.invalidate('website', 'must be a valid website address');
  }
  if (typeof this.employeeCount === 'number') {
    this.size = sizeForEmployeeCount(this.employeeCount);
  }
});

companySchema.index({ domain: 1 }, { unique: true });
// Prefix search on name (decisions.md Q-07) and sort by name.
companySchema.index({ isArchived: 1, name: 1 });
companySchema.index({ isArchived: 1, intentScore: -1 });
companySchema.index({ isArchived: 1, annualRevenue: -1 });
companySchema.index({ industry: 1, location: 1, size: 1, status: 1 });
companySchema.index({ assignedTo: 1 });

export const Company = mongoose.model('Company', companySchema);
