const Redis = require('ioredis');
const config = require('./env');
const logger = require('./logger');

// small in-memory store, used when redis is not set up
class MemoryStore {
  constructor() {
    this.map = new Map();
  }
  async get(key) {
    const item = this.map.get(key);
    if (!item) return null;
    if (item.exp < Date.now()) {
      this.map.delete(key);
      return null;
    }
    return item.val;
  }
  async set(key, val, ttl) {
    this.map.set(key, { val, exp: Date.now() + ttl * 1000 });
  }
  async incr(key) {
    const cur = Number((await this.get(key)) || 0) + 1;
    this.map.set(key, { val: String(cur), exp: Infinity });
    return cur;
  }
  async quit() {
    this.map.clear();
  }
}

let store = new MemoryStore();
let kind = 'memory';

async function initCache() {
  if (!config.redisUrl) {
    logger.info('No REDIS_URL, using in-memory cache');
    return;
  }
  const client = new Redis(config.redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 });
  client.on('error', (err) => logger.warn({ err: err.message }, 'Redis error'));
  try {
    await client.connect();
    store = client;
    kind = 'redis';
    logger.info('Redis cache connected');
  } catch (err) {
    logger.warn({ err: err.message }, 'Redis not reachable, using in-memory cache');
    client.disconnect();
  }
}

const getStore = () => store;
const cacheKind = () => kind;

async function closeCache() {
  await store.quit();
}

module.exports = { initCache, getStore, cacheKind, closeCache, MemoryStore };
