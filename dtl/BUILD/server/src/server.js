const express = require('express');
const cors = require('cors');
const path = require('path');
const { PORT } = require('./config/constants');
const { connectDB } = require('./db/mongo');
const apiRoutes = require('./routes/api');
const { envelopeMiddleware } = require('./middleware/envelope');
const { searchIndexService } = require('./services/searchIndexService');
const { startSweeperJob } = require('./jobs/sweeper');

const app = express();

// Security & CORS Middleware
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(self)');
  next();
});

app.use(cors({
  origin: (origin, cb) => cb(null, origin || true),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Reservation-Secret']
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

// API Routes (versioned under /api/v1 and /api) with response envelope
app.use('/api/v1', envelopeMiddleware, apiRoutes);
app.use('/api', envelopeMiddleware, apiRoutes);

// In production, serve static React frontend build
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
          <head><title>Medicine Availability Platform API</title></head>
          <body style="font-family: system-ui, sans-serif; padding: 40px; line-height: 1.6; max-width: 600px; margin: auto;">
            <h2>Public Healthcare Medicine Availability Platform</h2>
            <p>API Server is running successfully on port ${PORT} with MongoDB.</p>
            <p><a href="/api/v1/health">Check API Health</a> | <a href="/api/v1/search/medicines?q=dolo">Test Search API</a></p>
          </body>
        </html>
      `);
    }
  });
});

// Standardized Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('[SERVER ERROR]', err);
  const status = err.status || 500;
  res.status(status).json({
    success: false,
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
  await searchIndexService.buildIndex().catch(() => {});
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

module.exports = { app, server, start };
