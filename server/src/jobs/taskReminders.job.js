import cron from 'node-cron';
import { notify } from '../services/notification.service.js';
import { findTasksDueSoon, markOverdueTasks } from '../services/task.service.js';
import { logger } from '../utils/logger.js';

// Time-based notifications (architecture §5.6, ADR-10): reminders for tasks due within 24 hours
// (decisions.md A-07) and Overdue marking. Runs in the API process; one server instance (A-08).

export const TASK_REMINDER_SCHEDULE = '*/15 * * * *'; // every 15 minutes

/**
 * One run of the job. Safe to repeat: the due-soon notification's dedupeKey includes the due
 * date, so it is sent once per task and due date (a rescheduled task is reminded again).
 * @returns {Promise<{ overdue: number, dueSoon: number }>}
 */
export async function runTaskReminders(now = new Date()) {
  const overdue = await markOverdueTasks(now);

  let dueSoon = 0;
  for (const task of await findTasksDueSoon(now)) {
    const sent = await notify({
      recipients: [task.assignedTo],
      type: 'task_due_soon',
      title: 'Task due soon',
      message: `"${task.title}" is due within 24 hours.`,
      entityType: 'task',
      entityId: task._id,
      dedupeKey: `task:${task._id}:due-soon:${task.dueDate.getTime()}`,
    });
    dueSoon += sent.length;
  }
  return { overdue, dueSoon };
}

async function runSafely() {
  try {
    const { overdue, dueSoon } = await runTaskReminders();
    if (overdue || dueSoon) {
      logger.info(`Task reminders: ${overdue} marked overdue, ${dueSoon} due-soon notifications`);
    }
  } catch (error) {
    logger.error('Task reminder job failed:', error.message);
  }
}

/** Runs the job once now (catches up after a restart), then on the schedule. */
export function scheduleTaskReminders() {
  runSafely();
  return cron.schedule(TASK_REMINDER_SCHEDULE, runSafely, {
    name: 'task-reminders',
    noOverlap: true,
  });
}
