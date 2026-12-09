import { Notification } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { expectDuplicateKey, expectValidationError, objectId } from '../helpers/factories.js';

useTestDatabase();

const notificationData = (overrides = {}) => ({
  recipient: objectId(),
  type: 'task_due_soon',
  title: 'Task due tomorrow',
  entityType: 'task',
  entityId: objectId(),
  ...overrides,
});

describe('Notification model', () => {
  it('requires recipient, type and title', async () => {
    await expectValidationError(new Notification({}).validate(), ['recipient', 'type', 'title']);
  });

  it('defaults to unread', async () => {
    const notification = await Notification.create(notificationData());
    expect(notification).toMatchObject({ read: false, readAt: null });
  });

  it('rejects unknown type and entity type', async () => {
    await expectValidationError(
      new Notification(notificationData({ type: 'hello', entityType: 'contact' })).validate(),
      ['type', 'entityType'],
    );
  });

  it('rejects a repeated dedupeKey but allows many notifications without one', async () => {
    await Notification.create(notificationData({ dedupeKey: 'task:1:due-soon' }));
    await expectDuplicateKey(
      Notification.create(notificationData({ dedupeKey: 'task:1:due-soon' })),
    );

    await Notification.create(notificationData());
    await expect(Notification.create(notificationData())).resolves.toBeDefined();
  });
});
