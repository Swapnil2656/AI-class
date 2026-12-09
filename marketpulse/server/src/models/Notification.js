import mongoose from 'mongoose';
import { NOTIFICATION_ENTITY_TYPES, NOTIFICATION_TYPES } from '../utils/constants.js';

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    message: { type: String, trim: true, maxlength: 500 },
    // Lets the UI link to the related record.
    entityType: { type: String, enum: NOTIFICATION_ENTITY_TYPES },
    entityId: { type: Schema.Types.ObjectId },
    read: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
    // e.g. "task:<id>:due-soon"; stops jobs and retries sending the same notification twice.
    dedupeKey: { type: String, trim: true, maxlength: 200 },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });

export const Notification = mongoose.model('Notification', notificationSchema);
