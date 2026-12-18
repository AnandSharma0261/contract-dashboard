const crypto = require('crypto');
const { getStore } = require('../config/cache');
const config = require('../config/env');
const logger = require('../config/logger');

const NS_KEY = 'contracts:ns';

// bumping this number makes all old contract cache keys useless
const currentNs = async () => (await getStore().get(NS_KEY)) || '0';

const hash = (obj) => crypto.createHash('sha1').update(JSON.stringify(obj)).digest('hex');

async function remember(scope, params, fn, ttl = config.cacheTtl) {
  let key;
  try {
    key = `contracts:${await currentNs()}:${scope}:${hash(params)}`;
    const hit = await getStore().get(key);
    if (hit) return JSON.parse(hit);
  } catch (err) {
    logger.warn({ err: err.message }, 'cache read failed');
  }

  const data = await fn();

  if (key) {
    const store = getStore();
    const value = JSON.stringify(data);
    const write = store.constructor.name === 'MemoryStore' ? store.set(key, value, ttl) : store.set(key, value, 'EX', ttl);
    write.catch((err) => logger.warn({ err: err.message }, 'cache write failed'));
  }
  return data;
}

async function invalidateContracts() {
  try {
    await getStore().incr(NS_KEY);
  } catch (err) {
    logger.warn({ err: err.message }, 'cache invalidate failed');
  }
}

module.exports = { remember, invalidateContracts };
