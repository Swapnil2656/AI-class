import mongoose from 'mongoose';
import { TASK_STATUSES } from '../utils/constants.js';

const { Schema } = mongoose;

const taskSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 2000 },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: Schema.Types.ObjectId, ref: 'Company', default: null },
    lead: { type: Schema.Types.ObjectId, ref: 'Lead', default: null },
    dueDate: { type: Date, required: true },
    // Overdue is set by the scheduled job (Task 10).
    status: { type: String, enum: TASK_STATUSES, default: 'Pending' },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

taskSchema.pre('validate', async function () {
  if (!this.isModified('status')) return;
  if (this.status === 'Completed') this.completedAt ??= new Date();
  else this.completedAt = null;
});

taskSchema.index({ assignedTo: 1, status: 1, dueDate: 1 });

export const Task = mongoose.model('Task', taskSchema);
