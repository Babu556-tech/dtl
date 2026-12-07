process.env.VERCEL = '1';

const { app } = require('../server/src/server');
const { connectDB } = require('../server/src/db/mongo');
const { searchIndexService } = require('../server/src/services/searchIndexService');

module.exports = async function handler(req, res) {
  try {
    await connectDB();
    await searchIndexService.ensureLoaded();
    return app(req, res);
  } catch (err) {
    console.error('[SERVERLESS BOOT ERROR]', err?.message || err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({
      success: false,
      error: { code: 'SERVERLESS_INIT_ERROR', message: 'Database initialization failed' }
    }));
  }
};

