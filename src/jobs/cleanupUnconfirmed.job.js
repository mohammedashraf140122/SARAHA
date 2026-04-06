const cron = require('node-cron');
const User = require('../models/user.model');

function startCleanupUnconfirmedUsers() {
  cron.schedule('0 * * * *', async () => {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    try {
      const result = await User.deleteMany({
        isEmailConfirmed: false,
        createdAt: { $lt: cutoff },
      });
      if (result.deletedCount > 0) {
        // eslint-disable-next-line no-console
        console.log(`[cron] Removed ${result.deletedCount} unconfirmed user(s).`);
      }
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error('[cron] cleanupUnconfirmed failed', e);
    }
  });
}

module.exports = { startCleanupUnconfirmedUsers };
