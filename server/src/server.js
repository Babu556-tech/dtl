const path = require('path');
try {
  require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
  require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
} catch (_) {}

const express = require('express');
const cors = require('cors');
const { PORT } = require('./config/constants');
const { connectDB } = require('./db/mongo');
const apiRoutes = require('./routes/api');
const { startSweeperJob, runSweep, runSweepIfDue } = require('./jobs/sweeper');

const app = express();
if (process.env.CLERK_SECRET_KEY) {
  try {
    const { clerkMiddleware } = require('@clerk/express');
    const clerkHandler = clerkMiddleware();
    app.use((req, res, next) => {
      try {
        return clerkHandler(req, res, (err) => {
          if (err) {
            console.warn('[Clerk] Request middleware skipped:', err.message);
          }
          return next();
        });
      } catch (err) {
        console.warn('[Clerk] Middleware error bypassed:', err.message);
        return next();
      }
    });
  } catch (err) {
    console.warn('[Clerk] Express middleware could not be loaded:', err.message);
  }
}

// Middleware
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging in development
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    if (req.path.startsWith('/api')) {
      console.log(`[API] ${req.method} ${req.path} -> ${res.statusCode} (${duration}ms)`);
    }
  });
  next();
});

// Ensure MongoDB connection and lazy hold-expiration sweep on every API call (serverless-safe)
app.use(['/api/v1', '/api'], async (req, res, next) => {
  try {
    await connectDB();
    if (
      (process.env.VERCEL || process.env.VERCEL_ENV) &&
      (req.path.startsWith('/reservations') || req.path.startsWith('/search') || req.path.startsWith('/facilities'))
    ) {
      await runSweepIfDue(60000);
    }
    return next();
  } catch (err) {
    console.error('[DB MIDDLEWARE ERROR]', err.message);
    return res.status(503).json({
      error: {
        code: err.code || 'DATABASE_UNAVAILABLE',
        message: err.message || 'Database connection unavailable'
      }
    });
  }
});

// Optional Vercel Cron / manual trigger endpoint to expire held reservations
app.get(['/api/cron/sweep', '/api/v1/cron/sweep'], async (req, res) => {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && req.headers.authorization !== `Bearer ${cronSecret}`) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid cron secret' } });
  }
  const result = await runSweep();
  return res.json({ ok: true, ...result, timestamp: new Date().toISOString() });
});

// API Routes (versioned under /api/v1 and /api)
app.get(['/api', '/api/v1'], (req, res) => {
  return res.json({
    status: 'ok',
    service: 'Swasthya Healthcare Availability API',
    health: '/api/v1/health'
  });
});

app.use('/api/v1', apiRoutes);
app.use('/api', apiRoutes);

// JSON 404 for unmatched API routes instead of falling back to HTML
app.use(['/api/v1', '/api'], (req, res) => {
  return res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `API endpoint not found: ${req.method} ${req.originalUrl}`
    }
  });
});

// In non-serverless environments (local npm start), serve built React frontend
if (!process.env.VERCEL && !process.env.VERCEL_ENV) {
  const clientBuildPath = path.resolve(__dirname, '../../client/dist');
  app.use(express.static(clientBuildPath));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    const indexPath = path.join(clientBuildPath, 'index.html');
    res.sendFile(indexPath, (err) => {
      if (err) {
        res.status(200).send(`
          <!DOCTYPE html>
          <html>
            <head><title>Swasthya Healthcare Platform API</title></head>
            <body style="font-family: system-ui, sans-serif; padding: 40px; line-height: 1.6; max-width: 600px; margin: auto;">
              <h2>Swasthya (ಸ್ವಾಸ್ಥ್ಯ) Healthcare Availability Platform</h2>
              <p>API Server is running successfully on port ${PORT} with MongoDB.</p>
              <p><a href="/api/v1/health">Check API Health</a> | <a href="/api/v1/search/medicines?q=dolo">Test Search API</a></p>
            </body>
          </html>
        `);
      }
    });
  });
}

// Standardized Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', err);
  const status = err.status || 500;
  res.status(status).json({
    error: {
      code: err.code || 'INTERNAL_SERVER_ERROR',
      message: err.message || 'An unexpected error occurred'
    }
  });
});

// Start server after connecting to MongoDB
let server;
async function start() {
  await connectDB();
  server = app.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`🚀 Medicine Availability Platform API Server running!`);
    console.log(`📡 URL: http://localhost:${PORT}`);
    console.log(`🩺 Health: http://localhost:${PORT}/api/v1/health`);
    console.log(`🍃 Database: MongoDB connected`);
    console.log(`=======================================================`);

    // Start background reservation & stale monitor sweeper
    startSweeperJob();
  });
}

if (require.main === module) {
  start().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

app.app = app;
app.start = start;

module.exports = app;
