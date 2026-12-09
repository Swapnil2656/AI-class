import { Activity } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { expectDuplicateKey, expectValidationError } from '../helpers/factories.js';

useTestDatabase();

const activityData = (overrides = {}) => ({
  eventId: '6f1c3e2a-8b9d-4f6e-a1b2-c3d4e5f60718',
  visitorId: 'visitor-1',
  sessionId: 'session-1',
  eventType: 'pricing_page_visit',
  page: '/pricing',
  ...overrides,
});

describe('Activity model', () => {
  it('requires eventId, visitorId, sessionId and eventType', async () => {
    await expectValidationError(new Activity({}).validate(), [
      'eventId',
      'visitorId',
      'sessionId',
      'eventType',
    ]);
  });

  it('defaults company to null and occurredAt to now', async () => {
    const activity = await Activity.create(activityData());
    expect(activity.company).toBeNull();
    expect(activity.occurredAt).toBeInstanceOf(Date);
  });

  it('rejects an unknown event type and oversized metadata', async () => {
    await expectValidationError(
      new Activity(
        activityData({ eventType: 'login', metadata: { blob: 'x'.repeat(3000) } }),
      ).validate(),
      ['eventType', 'metadata'],
    );
  });

  it('rejects a duplicate eventId', async () => {
    await Activity.create(activityData());
    await expectDuplicateKey(Activity.create(activityData({ page: '/pricing?again' })));
  });
});
