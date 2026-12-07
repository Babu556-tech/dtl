# Swasthya 2.0 — Vercel & MongoDB Atlas Deployment Guide

---

## 1. Selected Cloud Architecture & Regions (Bengaluru Latency Optimization)

| Layer | Provider / Config | Region | Verified Constraints |
|---|---|---|---|
| **Frontend + Edge CDN** | Vercel Static (`client/dist`) | Global CDN (Mumbai Edge POP) | Build: `npm run build:client` (`vite build`) |
| **Backend Serverless API** | Vercel Node Serverless (`BUILD/api/index.js`) | **`bom1` (Mumbai, India)** | Configured via `"regions": ["bom1"]` in `BUILD/vercel.json`. Hobby plan limits project to 1 region, 100 GB bandwidth, 300s max function duration, and 1 cron run/day. |
| **Database** | MongoDB Atlas `M0` Free Tier | **AWS `ap-south-1` (Mumbai)** | 3-node replica set (supports ACID MongoDB transactions), 512 MB storage, 500 max connections. Connection pool capped at `maxPoolSize: 5` per serverless instance in [mongo.js](file:///c:/Users/bsg/Desktop/dtl_temp/dtl/BUILD/server/src/db/mongo.js). |

---

## 2. Stateless Serverless Guarantees

1. **No `app.listen()` in `api/index.js`:** Exports `(req, res)` directly using cached `connectDB()` & `searchIndexService.ensureLoaded()`.
2. **No `setInterval` Dependency (`sweeper.js`):** Automatically disabled when `VERCEL=1`. Overdue holds transition to `expired` via idempotent **lazy expiry** (`expireOverdueReservations`) executed on search, medicine details, pickup lookup, and hold creation.
3. **Hobby-Safe Cron Backstop:** Daily cron at `02:00 UTC` hits `POST /api/v1/maintenance` protected by `Authorization: Bearer <CRON_SECRET>` (`crypto.timingSafeEqual`).
4. **Database-Backed Rate Limiting:** Pickup lookup and reservation creation counters persist in MongoDB `RateLimitBucket` with TTL auto-cleanup (`rateLimit.js`), surviving cold starts.
5. **SPA Rewrites:** Non-asset routes (`/medicine/:id`, `/r/:id`, `/staff`, `/admin`, `/privacy`) rewrite cleanly to `/index.html`.

---

## 3. Required Environment Variables (Vercel Project Settings)

Configure separately for **Preview** (`medicine_platform_demo`) and **Production** (`medicine_platform`):

- `MONGODB_URI` — Atlas SRV connection string (`mongodb+srv://...`)
- `MONGODB_DB` — `medicine_platform_demo` (Preview) / `medicine_platform` (Production)
- `JWT_SECRET` — Strong 32+ char random secret (required on startup)
- `CRON_SECRET` — Random secret matching Vercel cron Authorization header
- `DEMO_MODE` — `true` ONLY on Preview/Demo deployments; **`false` in Production**
- `DEMO_PASSWORD` — Required when seeding `medicine_platform_demo` (never set in production)
- `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_SUBJECT` — Optional Web Push keys (`npx web-push generate-vapid-keys`)
- `ENABLE_DIAGNOSTICS=false`

---

## 4. Deploy Instructions

1. Connect repository (`https://github.com/Babu556-tech/dtl`) in Vercel at either repo root `.` (configured by root `vercel.json` + `api/index.js` + `package.json`) or with **Root Directory** set to `BUILD` (configured by `BUILD/vercel.json`).
2. Provision an AWS `ap-south-1` (Mumbai) M0 cluster on MongoDB Atlas and allow Vercel serverless IP access (`0.0.0.0/0` + TLS SRV credentials).
3. Add the environment variables above in Vercel Dashboard (Preview vs Production).
4. For initial Admin seeding against target `MONGODB_URI` / `MONGODB_DB`: run `npm run seed:admin` from `dtl/BUILD` with `ADMIN_PASSWORD` exported (or `npm run demo:reseed` strictly for Preview `medicine_platform_demo`).
5. Trigger deploy; verify `GET https://<your-domain>/api/v1/health` returns `200 OK`.

