# Task 10: Tasks, Notifications and Real-Time Delivery

**Status:** Done (2026-12-10) · **Phase:** P10 in [implementation.md](../implementation.md#phase-10--tasks-notifications-and-real-time) · **Depends on:** Tasks 06, 08, 09 · **Branch:** committed directly to `main` (D-03 revised)

## Objective
Follow-up task management, stored notifications, real-time delivery with Socket.IO, and time-based reminders (Spec Module 8).

## Read before starting
- [AGENTS.md](../AGENTS.md)
- [architecture.md](../architecture.md) §5.4 Tasks and Notifications, §5.5 (socket events), §5.6 (triggers), ADR-10
- [decisions.md](../decisions.md) A-07
- `services/lead.service.js`, `services/intentScoring.service.js`, `services/campaignAnalytics.service.js` (notification call sites)

## Requirements
1. Tasks API: list (`view=pending`, `view=overdue`, `status`, `assignedTo`, pagination), create, update (Completed sets `completedAt`), delete (creator, Admin, Sales Manager). Assignment: rep → self, manager → team, Admin → anyone. Linked company/lead must be in scope.
2. `notification.service.notify(...)`: save (skip duplicate `dedupeKey`), then emit `notification:new` to `user:<id>`.
3. Notifications API: list with unread count, mark one read, mark all read — own notifications only.
4. Socket.IO on the HTTP server; handshake verifies the JWT like `authenticate`; each socket joins its own user room only.
5. Triggers: high-intent company (level becomes High), lead assigned, lead status changed (not to the actor), campaign target reached (once per campaign), task due within 24 h (once per task).
6. Reminder job (node-cron): due-soon notifications and marking overdue tasks; not scheduled in tests; handler exported for testing.
7. UI: Tasks page (Pending, Overdue, Completed tabs; create/edit; mark complete), "Add follow-up task" on lead and company pages, `SocketContext`, notification bell with unread badge, Notifications page.

## Technical constraints
- Notifications are created only via `notification.service`.
- Save first, then emit.
- One server instance (no Redis adapter).

## Expected files
| Create | Modify |
|---|---|
| `validators/task.validator.js`, `services/task.service.js`, `services/notification.service.js`, task and notification controllers and routes, `sockets/index.js`, `jobs/taskReminders.job.js`, `integration/tasks.test.js`, `integration/notifications.test.js`, `integration/socket.test.js`, `unit/taskReminders.test.js`, `client/src/context/SocketContext.jsx`, `features/tasks/*`, `features/notifications/*`, `pages/tasks/*`, `pages/notifications/*` | `server.js`, `routes/index.js`, `lead.service.js`, `intentScoring.service.js`, `campaignAnalytics.service.js`, `AppLayout.jsx`, lead and company detail pages, `main.jsx` |

## Acceptance criteria
- [x] A rep sees a live toast when a lead is assigned to them; the notification is also on the Notifications page later.
- [x] Each of the five triggers creates exactly one notification for the right recipients.
- [x] Running the reminder job twice sends one due-soon notification; overdue tasks get status Overdue.
- [x] A socket without a valid token is refused; events reach only the recipient.
- [x] A rep cannot read or change another rep's task (404).
- [x] `npm test` and `npm run lint` pass.

## Testing
- Integration tests for tasks, notifications, sockets; unit test for the reminder job.

## Documentation updates
- [traceability.md](../traceability.md): TASK-01–TASK-05, NOTIF-01–NOTIF-07, LEAD-06
- [project-context.md](../project-context.md) Part B

## Out of scope
- Email or push notifications; notification preferences; scaling to multiple servers.

## Completion report
Use the format in [AGENTS.md §8](../AGENTS.md#8-completion-report-format).
