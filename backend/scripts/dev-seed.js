/**
 * Seeds the running local MongoDB (port 27017).
 * Run AFTER dev-start.js has started the server.
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });

// Point to local mongo if MONGODB_URI is the docker default
if (!process.env.MONGODB_URI || process.env.MONGODB_URI.includes('mongo:27017')) {
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/reimbursePe';
}

require('../seeds/seed');
