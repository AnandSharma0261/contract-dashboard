const http = require('http');
const config = require('./config/env');
const logger = require('./config/logger');
const { connectDB, disconnectDB } = require('./config/db');
const { initCache, closeCache } = require('./config/cache');
const { initSocket, closeSocket } = require('./socket');
const { startExpiryJob, stopExpiryJob } = require('./jobs/expiry.job');
const createApp = require('./app');

async function start() {
  await connectDB();
  await initCache();

  const server = http.createServer(createApp());
  initSocket(server);
  startExpiryJob();

  server.listen(config.port, () => logger.info(`API running on http://localhost:${config.port}`));

  const shutdown = async (signal) => {
    logger.info({ signal }, 'Shutting down');
    stopExpiryJob();
    setTimeout(() => process.exit(1), 10000).unref();
    // closing socket.io also closes the http server
    await closeSocket();
    await Promise.allSettled([disconnectDB(), closeCache()]);
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

process.on('unhandledRejection', (err) => logger.error({ err }, 'Unhandled rejection'));

start().catch((err) => {
  logger.fatal({ err }, 'Failed to start');
  process.exit(1);
});
