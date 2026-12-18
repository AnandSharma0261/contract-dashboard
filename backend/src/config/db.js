const mongoose = require('mongoose');
const config = require('./env');
const logger = require('./logger');

let supportsTxn = false;

async function connectDB(uri = config.mongoUri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);

  // transactions only work on a replica set
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  supportsTxn = Boolean(hello.setName);
  logger.info({ transactions: supportsTxn }, 'MongoDB connected');
}

async function disconnectDB() {
  await mongoose.disconnect();
}

// runs fn inside a transaction if we can, otherwise just runs it
async function withTransaction(fn) {
  if (!supportsTxn) return fn(undefined);
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

module.exports = { connectDB, disconnectDB, withTransaction };
