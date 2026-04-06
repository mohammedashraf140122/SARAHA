const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = require('./src/app');
const { connectDB } = require('./src/config/db');
const { configureGoogleStrategy } = require('./src/config/passport.google');
const { startCleanupUnconfirmedUsers } = require('./src/jobs/cleanupUnconfirmed.job');
const { connectRedis } = require('./src/services/redis.service');

const preferredPort = Number(process.env.PORT) || 5000;
const portFallbackEnabled =
  process.env.NODE_ENV !== 'production' && process.env.PORT_FALLBACK !== '0';

function listenOnce(port) {
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => {
      resolve({ server, port });
    });
    server.once('error', reject);
  });
}

async function listenWithOptionalFallback() {
  const maxExtra = portFallbackEnabled ? 30 : 0;
  let port = preferredPort;
  for (let attempt = 0; attempt <= maxExtra; attempt += 1) {
    try {
      return await listenOnce(port);
    } catch (err) {
      if (err.code !== 'EADDRINUSE') {
        throw err;
      }
      if (attempt === maxExtra) {
        // eslint-disable-next-line no-console
        console.error(
          `Port ${preferredPort} is in use${
            maxExtra ? ` (tried up to ${preferredPort + maxExtra})` : ''
          }. Stop the other process, set a free PORT in .env, or unset PORT_FALLBACK only in production.`
        );
        process.exit(1);
      }
      if (attempt === 0 && maxExtra > 0) {
        // eslint-disable-next-line no-console
        console.warn(
          `[dev] Port ${port} busy — trying ${port + 1}… (disable with PORT_FALLBACK=0 in .env)`
        );
      }
      port += 1;
    }
  }
  throw new Error('listenWithOptionalFallback: unreachable');
}

configureGoogleStrategy();

connectDB()
  .then(() => connectRedis())
  .then(async () => {
    startCleanupUnconfirmedUsers();
    const { port } = await listenWithOptionalFallback();
    if (port !== preferredPort) {
      // eslint-disable-next-line no-console
      console.warn(
        `[dev] Using port ${port} instead of ${preferredPort}. Update Postman baseUrl / APP_BASE_URL if needed.`
      );
    }
    // eslint-disable-next-line no-console
    console.log(`Saraha API listening on port ${port}`);
  })
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Startup failed:', err.message || err);
    process.exit(1);
  });
