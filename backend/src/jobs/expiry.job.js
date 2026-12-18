const config = require('../config/env');
const logger = require('../config/logger');
const contractService = require('../services/contract.service');

let timer = null;

async function run() {
  try {
    const count = await contractService.expireOverdue();
    if (count) logger.info({ count }, 'Marked contracts as expired');
  } catch (err) {
    logger.error({ err }, 'Expiry job failed');
  }
}

function startExpiryJob() {
  run();
  timer = setInterval(run, config.expiryJobMinutes * 60 * 1000);
  timer.unref();
}

const stopExpiryJob = () => timer && clearInterval(timer);

module.exports = { startExpiryJob, stopExpiryJob, run };
