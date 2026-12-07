process.env.MONGODB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/medicine_platform_test';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');

const handler = require('../../api/index');
const dtlHandler = require('../../../api/index');
const repoRootHandler = require('../../../../api/index');
const { startSweeperJob } = require('../src/jobs/sweeper');

test.after(async () => {
  await mongoose.disconnect();
});

test('serverless api/index.js (BUILD, dtl, and repo root) handles /api/v1/health cleanly without setInterval or app.listen', async () => {
  assert.equal(process.env.VERCEL, '1');
  assert.equal(startSweeperJob(), null, 'Background setInterval sweeper must stay disabled in serverless mode');

  for (const fn of [handler, dtlHandler, repoRootHandler]) {
    const srv = http.createServer(fn);
    await new Promise((resolve) => srv.listen(0, resolve));
    try {
      const port = srv.address().port;
      const res = await fetch(`http://127.0.0.1:${port}/api/v1/health`);
      assert.equal(res.status, 200);
      const body = await res.json();
      assert.equal(body.status, 'ok');
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    } finally {
      srv.close();
    }
  }
});
