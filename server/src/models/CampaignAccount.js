import mongoose from 'mongoose';

const { Schema } = mongoose;

// Join collection between campaigns and the companies they target (Spec Module 6).
const campaignAccountSchema = new Schema(
  {
    campaign: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true },
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
    addedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

campaignAccountSchema.index({ campaign: 1, company: 1 }, { unique: true });

export const CampaignAccount = mongoose.model('CampaignAccount', campaignAccountSchema);
