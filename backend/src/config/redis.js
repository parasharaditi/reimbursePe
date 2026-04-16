const Redis = require('ioredis');
const logger = require('../utils/logger');

let client;

const getRedisClient = () => {
  if (!client) {
    client = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: false,
    });

    client.on('connect', () => logger.info('Redis connected'));
    client.on('error', (err) => logger.error(`Redis error: ${err.message}`));
    client.on('close', () => logger.warn('Redis connection closed'));
  }
  return client;
};

module.exports = { getRedisClient };
