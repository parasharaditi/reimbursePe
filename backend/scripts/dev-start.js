/**
 * Development startup script — spins up an in-process MongoDB,
 * then starts the Express server against it.
 * Usage: node scripts/dev-start.js
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

const { MongoMemoryServer } = require('mongodb-memory-server');

(async () => {
  console.log('Starting MongoDB (downloading binary if first run — this may take a minute)…');
  const mongod = await MongoMemoryServer.create({
    instance: { port: 27017, dbName: 'reimbursePe' },
  });

  const baseUri = mongod.getUri();
  const uri = baseUri.endsWith('/') ? `${baseUri}reimbursePe` : `${baseUri}/reimbursePe`;
  process.env.MONGODB_URI = uri;
  console.log(`MongoDB running at ${uri}`);

  // Now start the app
  require('../src/server');

  const shutdown = async (sig) => {
    console.log(`\n${sig} — stopping MongoDB…`);
    await mongod.stop();
    process.exit(0);
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
})();
