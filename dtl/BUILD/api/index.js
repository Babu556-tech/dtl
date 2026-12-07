process.env.VERCEL = '1';

let cachedDeps = null;

function getServerlessDeps() {
  if (!cachedDeps) {
    const { app } = require('../server/src/server');
    const { connectDB } = require('../server/src/db/mongo');
    const { searchIndexService } = require('../server/src/services/searchIndexService');
    cachedDeps = { app, connectDB, searchIndexService };
  }
  return cachedDeps;
}

module.exports = async function handler(req, res) {
  try {
    const { app, connectDB, searchIndexService } = getServerlessDeps();
    await connectDB();
    await searchIndexService.ensureLoaded();
    return app(req, res);
  } catch (err) {
    const code = err?.code || 'SERVERLESS_INIT_ERROR';
    const status = Number.isInteger(err?.status) ? err.status : 503;
    console.error('[SERVERLESS BOOT ERROR]', code, err?.message || err);
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(JSON.stringify({
      success: false,
      error: {
        code,
        message: 'Service is temporarily unavailable. Check server database/environment configuration.'
      }
    }));
  }
};
