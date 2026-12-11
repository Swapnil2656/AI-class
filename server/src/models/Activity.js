import mongoose from 'mongoose';
import { EVENT_TYPE_VALUES } from '../utils/constants.js';

const { Schema } = mongoose;

const MAX_METADATA_BYTES = 2048;

// Append-only log of tracked website events (Spec Module 4).
const activitySchema = new Schema(
  {
    // Client-generated UUID; the unique index makes retries harmless (duplicate protection).
    eventId: { type: String, required: true, trim: true, maxlength: 64 },
    // Null until the visitor is identified (e.g. by an enquiry form).
    company: { type: Schema.Types.ObjectId, ref: 'Company', default: null },
    visitorId: { type: String, required: true, trim: true, maxlength: 64 },
    sessionId: { type: String, required: true, trim: true, maxlength: 64 },
    eventType: { type: String, enum: EVENT_TYPE_VALUES, required: true },
    page: { type: String, trim: true, maxlength: 500 },
    metadata: {
      type: Schema.Types.Mixed,
      default: () => ({}),
      validate: {
        validator: (value) => JSON.stringify(value ?? {}).length <= MAX_METADATA_BYTES,
        message: `metadata must be at most ${MAX_METADATA_BYTES} bytes`,
      },
    },
    occurredAt: { type: Date, required: true, default: Date.now },
  },
  { timestamps: true, minimize: false, toJSON: { versionKey: false } },
);

activitySchema.index({ eventId: 1 }, { unique: true });
activitySchema.index({ company: 1, occurredAt: -1 });
activitySchema.index({ visitorId: 1 });

export const Activity = mongoose.model('Activity', activitySchema);
