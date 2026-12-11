import { Company, sizeForEmployeeCount } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { companyData, expectDuplicateKey, expectValidationError } from '../helpers/factories.js';

useTestDatabase();

describe('Company model', () => {
  it('requires the spec fields', async () => {
    await expectValidationError(new Company({}).validate(), [
      'name',
      'website',
      'domain',
      'industry',
      'location',
      'employeeCount',
      'annualRevenue',
    ]);
  });

  it('derives domain from website and size from employee count', async () => {
    const company = await Company.create(
      companyData({ website: 'https://www.Example.com/about', employeeCount: 120 }),
    );
    expect(company.domain).toBe('example.com');
    expect(company.size).toBe('Medium');
    expect(company).toMatchObject({ status: 'Prospect', intentScore: 0, intentLevel: 'Low' });
  });

  it('re-derives size and domain when they change', async () => {
    const company = await Company.create(companyData());
    company.employeeCount = 300;
    company.website = 'new-name.example';
    await company.save();
    expect(company.size).toBe('Large');
    expect(company.domain).toBe('new-name.example');
  });

  it.each([
    [0, 'Small'],
    [49, 'Small'],
    [50, 'Medium'],
    [249, 'Medium'],
    [250, 'Large'],
  ])('%i employees → %s', (count, size) => {
    expect(sizeForEmployeeCount(count)).toBe(size);
  });

  it('rejects an invalid website, negative numbers and an unknown status', async () => {
    await expectValidationError(
      new Company(
        companyData({ website: 'not a site', employeeCount: -1, annualRevenue: -5, status: 'Hot' }),
      ).validate(),
      ['website', 'domain', 'employeeCount', 'annualRevenue', 'status'],
    );
  });

  it('rejects an intent score above 100', async () => {
    await expectValidationError(new Company(companyData({ intentScore: 101 })).validate(), [
      'intentScore',
    ]);
  });

  it('rejects a second company with the same domain', async () => {
    await Company.create(companyData({ website: 'https://abc-jewels.example' }));
    await expectDuplicateKey(
      Company.create(
        companyData({ name: 'ABC Jewels Ltd', website: 'www.ABC-Jewels.example/home' }),
      ),
    );
  });
});
