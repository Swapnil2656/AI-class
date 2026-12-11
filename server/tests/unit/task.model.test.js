import { Task } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { expectValidationError, objectId } from '../helpers/factories.js';

useTestDatabase();

const taskData = (overrides = {}) => ({
  title: 'Send quote to ABC Jewels',
  assignedTo: objectId(),
  createdBy: objectId(),
  dueDate: new Date('2027-01-15'),
  ...overrides,
});

describe('Task model', () => {
  it('requires title, assignee, creator and due date', async () => {
    await expectValidationError(new Task({}).validate(), [
      'title',
      'assignedTo',
      'createdBy',
      'dueDate',
    ]);
  });

  it('defaults to Pending and rejects unknown statuses', async () => {
    expect((await Task.create(taskData())).status).toBe('Pending');
    await expectValidationError(new Task(taskData({ status: 'Done' })).validate(), ['status']);
  });

  it('sets completedAt when completed and clears it when reopened', async () => {
    const task = await Task.create(taskData());
    task.status = 'Completed';
    await task.save();
    expect(task.completedAt).toBeInstanceOf(Date);

    task.status = 'In Progress';
    await task.save();
    expect(task.completedAt).toBeNull();
  });
});
