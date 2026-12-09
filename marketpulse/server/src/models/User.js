import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import {
  BCRYPT_SALT_ROUNDS,
  BCRYPT_TEST_SALT_ROUNDS,
  ROLE_VALUES,
  ROLES,
} from '../utils/constants.js';

const { Schema } = mongoose;

/** bcrypt cost: 12 everywhere except the test suite (ADR-07). */
export const passwordHashRounds = () =>
  process.env.NODE_ENV === 'test' ? BCRYPT_TEST_SALT_ROUNDS : BCRYPT_SALT_ROUNDS;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'must be a valid email address'],
    },
    // bcrypt hash. Never returned by queries unless asked for with .select('+password').
    password: { type: String, required: true, select: false },
    phone: { type: String, trim: true, maxlength: 30, default: null },
    role: { type: String, enum: ROLE_VALUES, required: true },
    // A Sales Rep's Sales Manager; defines the manager's team (decisions.md A-01).
    manager: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    // Users who own records are deactivated, not deleted.
    isActive: { type: Boolean, default: true },
    // Bumped on logout / password change / deactivation to invalidate issued JWTs (ADR-07).
    tokenVersion: { type: Number, default: 0, min: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.tokenVersion;
        return ret;
      },
    },
  },
);

userSchema.pre('validate', async function () {
  if (this.manager && this.role !== ROLES.SALES_REP) {
    this.invalidate('manager', 'only a sales rep can have a manager');
  }
});

// Hash only when the password was set or changed, so re-saving a user never double-hashes.
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, passwordHashRounds());
});

/** Requires the document to have been loaded with .select('+password'). */
userSchema.methods.comparePassword = function comparePassword(candidate) {
  if (!this.password || typeof candidate !== 'string') return Promise.resolve(false);
  return bcrypt.compare(candidate, this.password);
};

export const User = mongoose.model('User', userSchema);
