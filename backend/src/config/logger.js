const pino = require('pino');
const config = require('./env');

const logger = pino({
  level: config.logLevel,
  // never log tokens or passwords
  redact: ['req.headers.authorization', 'req.headers.cookie', '*.password'],
});

module.exports = logger;
