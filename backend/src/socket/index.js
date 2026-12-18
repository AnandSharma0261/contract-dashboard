const { Server } = require('socket.io');
const cookie = require('cookie-parser');
const config = require('../config/env');
const logger = require('../config/logger');
const { userFromToken, COOKIE_NAME } = require('../middlewares/auth');

let io = null;

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: config.corsOrigin, credentials: true },
  });

  // same login check as the api: cookie or token in handshake
  io.use(async (socket, next) => {
    const req = socket.request;
    cookie()(req, {}, () => {});
    const token = socket.handshake.auth?.token || req.cookies?.[COOKIE_NAME];
    const user = await userFromToken(token);
    if (!user) return next(new Error('unauthorized'));
    socket.data.user = user;
    next();
  });

  io.on('connection', (socket) => {
    const { user } = socket.data;
    socket.join(`user:${user._id}`);
    socket.join(`email:${user.email}`);
    if (user.role === 'admin') socket.join('admins');
    logger.debug({ userId: String(user._id) }, 'socket connected');
  });

  return io;
}

// tell everyone who can see this contract that it changed
function emitContractEvent(type, contract, actor) {
  if (!io || !contract) return;
  const rooms = ['admins', `user:${contract.owner?._id || contract.owner}`];
  for (const p of contract.parties || []) if (p.email) rooms.push(`email:${p.email}`);

  io.to(rooms).emit('contract:event', {
    type,
    contractId: String(contract._id || contract.id),
    title: contract.title,
    status: contract.status,
    version: contract.version,
    actor: actor ? { id: String(actor._id), name: actor.name } : null,
    at: new Date().toISOString(),
  });
}

function closeSocket() {
  return new Promise((resolve) => (io ? io.close(() => resolve()) : resolve()));
}

module.exports = { initSocket, emitContractEvent, closeSocket };
