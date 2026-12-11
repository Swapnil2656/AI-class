import mongoose from 'mongoose';

// Minimal valid field sets for model tests. Override any field per test.
export const objectId = () => new mongoose.Types.ObjectId();

export const userData = (overrides = {}) => ({
  name: 'Asha Rao',
  email: 'asha@marketpulse.test',
  password: 'correct-horse-battery',
  role: 'sales_rep',
  ...overrides,
});

export const companyData = (overrides = {}) => ({
  name: 'ABC Jewels',
  website: 'https://www.abc-jewels.example',
  industry: 'Jewellery',
  location: 'Mumbai',
  employeeCount: 120,
  annualRevenue: 25_000_000,
  ...overrides,
});

/** Asserts that a save/validate promise fails with a ValidationError on the given paths. */
export async function expectValidationError(promise, paths) {
  const error = await promise.then(
    () => null,
    (e) => e,
  );
  expect(error).toBeInstanceOf(mongoose.Error.ValidationError);
  expect(Object.keys(error.errors).sort()).toEqual([...paths].sort());
}

/** Asserts that a promise fails with a MongoDB duplicate-key error. */
export async function expectDuplicateKey(promise) {
  await expect(promise).rejects.toMatchObject({ code: 11000 });
}
