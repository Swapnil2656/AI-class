import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { authenticateToken } from '../services/auth.service.js';

// Real-time delivery (architecture §5.5, ADR-10): one Socket.IO server on the API's HTTP server,
// one room per user. Clients only listen; the server never accepts events from them.

let io = null;

export const userRoom = (userId) => `user:${userId}`;

/** Handshake check: the same token rules as the authenticate middleware. */
async function authenticateSocket(socket, next) {
  const token = socket.handshake.auth?.token;
  if (typeof token !== 'string' || token.length === 0) {
    next(new Error('Authentication required'));
    return;
  }
  try {
    const user = await authenticateToken(token);
    socket.data.userId = String(user._id);
    next();
  } catch {
    next(new Error('Invalid or expired session'));
  }
}

/** Attaches Socket.IO to the HTTP server. Each socket joins its own user room only. */
export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.CLIENT_URL },
    serveClient: false,
  });
  io.use(authenticateSocket);
  io.on('connection', (socket) => {
    socket.join(userRoom(socket.data.userId));
  });
  return io;
}

export const getIO = () => io;

/** Sends an event to every open socket of one user. Does nothing before initSocket (scripts, tests). */
export function emitToUser(userId, event, payload) {
  io?.to(userRoom(userId)).emit(event, payload);
}

/** Disconnects every socket and closes the HTTP server Socket.IO is attached to. */
export function closeSocket() {
  return new Promise((resolve) => {
    if (!io) {
      resolve();
      return;
    }
    io.close(() => resolve());
    io = null;
  });
}
