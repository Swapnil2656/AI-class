import mongoose from 'mongoose';

const { Schema } = mongoose;

const contactSchema = new Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'must be a valid email address'],
    },
    phone: { type: String, trim: true, maxlength: 30 },
    designation: { type: String, trim: true, maxlength: 100 },
    company: { type: Schema.Types.ObjectId, ref: 'Company', required: true },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

// One person per company; also serves "contacts of a company".
contactSchema.index({ company: 1, email: 1 }, { unique: true });

export const Contact = mongoose.model('Contact', contactSchema);
