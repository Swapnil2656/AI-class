import { Lead } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { expectValidationError, objectId } from '../helpers/factories.js';

useTestDatabase();

const leadData = (overrides = {}) => ({
  title: 'Gold display cases',
  company: objectId(),
  estimatedValue: 500_000,
  ...overrides,
});

describe('Lead model', () => {
  it('requires title, company and estimated value', async () => {
    await expectValidationError(new Lead({}).validate(), ['title', 'company', 'estimatedValue']);
  });

  it('defaults to status New and source manual', async () => {
    const lead = await Lead.create(leadData());
    expect(lead).toMatchObject({ status: 'New', source: 'manual', convertedAt: null });
  });

  it('rejects unknown status/source and a negative value', async () => {
    await expectValidationError(
      new Lead(leadData({ status: 'Won', source: 'cold_call', estimatedValue: -1 })).validate(),
      ['status', 'source', 'estimatedValue'],
    );
  });

  it('sets convertedAt when converted and clears it when moved back', async () => {
    const lead = await Lead.create(leadData());
    lead.status = 'Converted';
    await lead.save();
    expect(lead.convertedAt).toBeInstanceOf(Date);

    lead.status = 'Negotiation';
    await lead.save();
    expect(lead.convertedAt).toBeNull();
  });

  it('embeds notes with author and date', async () => {
    const author = objectId();
    const lead = await Lead.create(
      leadData({ notes: [{ text: 'Called, wants a quote', author }] }),
    );
    expect(lead.notes[0]).toMatchObject({ text: 'Called, wants a quote', author });
    expect(lead.notes[0].createdAt).toBeInstanceOf(Date);
    await expectValidationError(new Lead(leadData({ notes: [{ text: '' }] })).validate(), [
      'notes.0.text',
    ]);
  });

  it('allows a note without an author (a website enquiry message)', async () => {
    const lead = await Lead.create(leadData({ notes: [{ text: 'Please send pricing' }] }));
    expect(lead.notes[0].author).toBeNull();
  });
});
