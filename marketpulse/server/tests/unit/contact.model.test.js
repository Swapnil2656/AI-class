import { Contact } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { expectDuplicateKey, expectValidationError, objectId } from '../helpers/factories.js';

useTestDatabase();

const contactData = (overrides = {}) => ({
  firstName: 'Priya',
  lastName: 'Shah',
  email: 'priya@abc-jewels.example',
  company: objectId(),
  ...overrides,
});

describe('Contact model', () => {
  it('requires names, email and company', async () => {
    await expectValidationError(new Contact({}).validate(), [
      'firstName',
      'lastName',
      'email',
      'company',
    ]);
  });

  it('rejects the same email twice in one company', async () => {
    const company = objectId();
    await Contact.create(contactData({ company }));
    await expectDuplicateKey(
      Contact.create(contactData({ company, email: 'PRIYA@abc-jewels.example' })),
    );
  });

  it('allows the same email in different companies', async () => {
    await Contact.create(contactData());
    await expect(Contact.create(contactData())).resolves.toBeDefined();
  });
});
