import { runTaskReminders } from '../../src/jobs/taskReminders.job.js';
import { Notification, Task } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { createUserWithToken } from '../helpers/auth.js';

// The reminder job's handler, called directly (it is never scheduled under NODE_ENV=test).
useTestDatabase();

const HOUR = 60 * 60 * 1000;
const NOW = new Date('2026-12-10T09:00:00Z');
const at = (hours) => new Date(NOW.getTime() + hours * HOUR);

let rep;
let other;

const task = (overrides) =>
  Task.create({
    title: 'Follow-up call',
    assignedTo: rep.user._id,
    createdBy: rep.user._id,
    ...overrides,
  });

beforeEach(async () => {
  rep = await createUserWithToken('sales_rep');
  other = await createUserWithToken('sales_rep');
});

describe('runTaskReminders', () => {
  it('sends one due-soon notification per task even when run twice (NOTIF-03)', async () => {
    const soon = await task({ title: 'Call Priya', dueDate: at(5) });
    await task({ title: 'Edge of window', dueDate: at(24), assignedTo: other.user._id });
    await task({ title: 'Later', dueDate: at(25) });
    await task({ title: 'Done', dueDate: at(2), status: 'Completed' });

    expect(await runTaskReminders(NOW)).toEqual({ overdue: 0, dueSoon: 2 });
    expect(await runTaskReminders(new Date(NOW.getTime() + 15 * 60 * 1000))).toEqual({
      overdue: 0,
      dueSoon: 0,
    });

    const sent = await Notification.find({ recipient: rep.user._id }).lean();
    expect(sent).toEqual([
      expect.objectContaining({
        type: 'task_due_soon',
        title: 'Task due soon',
        message: '"Call Priya" is due within 24 hours.',
        entityType: 'task',
        entityId: soon._id,
      }),
    ]);
    expect(await Notification.countDocuments({ recipient: other.user._id })).toBe(1);
  });

  it('reminds again after the task is rescheduled', async () => {
    const soon = await task({ dueDate: at(5) });
    await runTaskReminders(NOW);
    await Task.updateOne({ _id: soon._id }, { dueDate: at(8) });
    expect((await runTaskReminders(NOW)).dueSoon).toBe(1);
  });

  it('marks open past-due tasks Overdue and leaves the rest alone (TASK-05)', async () => {
    const pending = await task({ dueDate: at(-1) });
    const inProgress = await task({ dueDate: at(-30), status: 'In Progress' });
    const done = await task({ dueDate: at(-2), status: 'Completed' });
    const future = await task({ dueDate: at(48) });

    expect((await runTaskReminders(NOW)).overdue).toBe(2);
    const status = async (doc) => (await Task.findById(doc._id)).status;
    expect(await status(pending)).toBe('Overdue');
    expect(await status(inProgress)).toBe('Overdue');
    expect(await status(done)).toBe('Completed');
    expect(await status(future)).toBe('Pending');
    // Overdue tasks get no due-soon reminder.
    expect(await Notification.countDocuments()).toBe(0);
    expect((await runTaskReminders(NOW)).overdue).toBe(0);
  });
});
