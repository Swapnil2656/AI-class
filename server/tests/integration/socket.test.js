import http from 'node:http';
import request from 'supertest';
import { io as connect } from 'socket.io-client';
import { createApp } from '../../src/app.js';
import { Company, Lead } from '../../src/models/index.js';
import { notify, NOTIFICATION_EVENT } from '../../src/services/notification.service.js';
import { closeSocket, initSocket } from '../../src/sockets/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { bearer, createUserWithToken } from '../helpers/auth.js';
import { companyData } from '../helpers/factories.js';

useTestDatabase();

const app = createApp();
let server;
let url;
const clients = [];

beforeAll(async () => {
  server = http.createServer(app);
  initSocket(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}`;
});

afterEach(() => {
  while (clients.length) clients.pop().disconnect();
});

afterAll(async () => {
  await closeSocket(); // also closes the HTTP server
});

/** Connects and resolves with the socket, or rejects with the handshake error message. */
function open(auth) {
  const socket = connect(url, { auth, transports: ['websocket'], reconnection: false });
  clients.push(socket);
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (error) => reject(error));
  });
}

const nextEvent = (socket, event, ms = 2000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${event} within ${ms} ms`)), ms);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });

/** Resolves with every event the socket received during `ms`. */
const collect = (socket, event, ms = 300) =>
  new Promise((resolve) => {
    const received = [];
    socket.on(event, (payload) => received.push(payload));
    setTimeout(() => resolve(received), ms);
  });

describe('Socket.IO handshake (NOTIF-06)', () => {
  it('refuses a connection without a token', async () => {
    await expect(open({})).rejects.toThrow('Authentication required');
  });

  it('refuses an invalid token and a token of a deactivated user', async () => {
    await expect(open({ token: 'not-a-jwt' })).rejects.toThrow('Invalid or expired session');
    const { token } = await createUserWithToken('sales_rep', { isActive: false });
    await expect(open({ token })).rejects.toThrow('Invalid or expired session');
  });

  it('accepts a valid token', async () => {
    const { token } = await createUserWithToken('sales_rep');
    const socket = await open({ token });
    expect(socket.connected).toBe(true);
  });
});

describe('notification:new delivery (NOTIF-06)', () => {
  it('reaches only the recipient, after the notification is saved', async () => {
    const rep = await createUserWithToken('sales_rep');
    const other = await createUserWithToken('sales_rep');
    const repSocket = await open({ token: rep.token });
    const otherSocket = await open({ token: other.token });

    const otherReceived = collect(otherSocket, NOTIFICATION_EVENT);
    const delivered = nextEvent(repSocket, NOTIFICATION_EVENT);
    const [saved] = await notify({
      recipients: [rep.user._id],
      type: 'task_due_soon',
      title: 'Task due soon',
    });

    expect(await delivered).toMatchObject({
      _id: saved._id.toString(),
      recipient: rep.user._id.toString(),
      title: 'Task due soon',
      read: false,
    });
    expect(await otherReceived).toEqual([]);
  });

  it('delivers to every open tab of the user', async () => {
    const rep = await createUserWithToken('sales_rep');
    const tabs = [await open({ token: rep.token }), await open({ token: rep.token })];
    const both = Promise.all(tabs.map((tab) => nextEvent(tab, NOTIFICATION_EVENT)));
    await notify({ recipients: [rep.user._id], type: 'lead_assigned', title: 'Lead assigned' });
    expect(await both).toHaveLength(2);
  });

  it('a rep sees a live event when a manager assigns them a lead', async () => {
    const manager = await createUserWithToken('sales_manager');
    const rep = await createUserWithToken('sales_rep', { manager: manager.user._id });
    const company = await Company.create(companyData({ assignedTo: rep.user._id }));
    const lead = await Lead.create({ title: 'Big order', company: company._id, estimatedValue: 1 });
    const repSocket = await open({ token: rep.token });

    const delivered = nextEvent(repSocket, NOTIFICATION_EVENT);
    const res = await request(app)
      .put(`/api/leads/${lead._id}`)
      .set(bearer(manager.token))
      .send({ assignedTo: rep.user._id.toString() });
    expect(res.status).toBe(200);
    expect(await delivered).toMatchObject({
      type: 'lead_assigned',
      entityType: 'lead',
      entityId: lead._id.toString(),
    });
  });
});
