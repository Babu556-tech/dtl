// Vercel Serverless Function entrypoint wrapping the Express application
const { app } = require('../server/src/server');

module.exports = app;

