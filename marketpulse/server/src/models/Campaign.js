import mongoose from 'mongoose';
import { CAMPAIGN_STATUSES, COMPANY_SIZES, MAX_INTENT_SCORE } from '../utils/constants.js';

const { Schema } = mongoose;

const trimmedList = [{ type: String, trim: true, maxlength: 100 }];

const campaignSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 2000 },
    // Arrays so one campaign can target several values, e.g. Medium and Large companies.
    targetIndustries: { type: trimmedList, default: [] },
    targetLocations: { type: trimmedList, default: [] },
    targetSizes: { type: [{ type: String, enum: COMPANY_SIZES }], default: [] },
    minIntentScore: { type: Number, default: 0, min: 0, max: MAX_INTENT_SCORE },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: CAMPAIGN_STATUSES, default: 'Draft' },
    // Q-05: the number of converted leads the campaign aims for (null = no target).
    targetConversions: { type: Number, min: 0, default: null },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

campaignSchema.pre('validate', async function () {
  if (this.startDate && this.endDate && this.endDate < this.startDate) {
    this.invalidate('endDate', 'must not be before startDate');
  }
});

export const Campaign = mongoose.model('Campaign', campaignSchema);
