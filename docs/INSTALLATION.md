# Installation Guide — Twiller X

## Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | ≥ 20 (tested on 24.14.1) | `node -v` |
| npm | ≥ 10 (tested on 11.11.0) | `npm -v` |
| Git | any recent | `git --version` |
| MongoDB | Atlas account **or** nothing (auto local fallback) | — |

## 1. Clone

```bash
git clone https://github.com/YOUR-ACCOUNT/twiller-x.git
cd twiller-x
```

## 2. Backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env`:

```dotenv
# Minimal local setup — everything else can stay empty for a demo
DATABASE_URL=            # leave empty → ephemeral local MongoDB (auto)
JWT_SECRET=change-me-jwt
SESSION_SECRET=change-me-session
APP_URL=http://localhost:3000
PORT=5000
SEED_DEMO=true
```

Run:

```bash
npm run seed     # optional: demo data (auto-runs on an empty database)
npm run dev      # nodemon → http://localhost:5000
npm test         # 14 automated tests
```

Verify: `curl http://localhost:5000/api/health` → `{"status":"ok", ...}`

## 3. Frontend

```bash
cd ../twiller
npm install
cp .env.example .env
npm run dev      # → http://localhost:3000
```

## 4. Verify communication

1. Open <http://localhost:3000>.
2. Click **"🚀 Demo: sign in as @twiller_demo"** (dev-only button — reads the OTP from `GET /api/dev/outbox`).
3. The dashboard loads tweets from `GET http://localhost:5000/api/tweets`.
4. Browser DevTools → Network: all `/api/*` requests return 200; no CORS errors.

Manual credentials: `demo@twillerx.local` / `Demo@1234` (Chrome requires a 6-digit email OTP — retrieve it from `http://localhost:5000/api/dev/outbox`; Microsoft Edge logs in without OTP).

## 5. Full production-style local run

```bash
# terminal 1
cd backend && npm start          # node index.js

# terminal 2
cd twiller && npm run build && npm start   # production build on :3000
```

## Troubleshooting

| Symptom | Fix |
|---|---|
| `EADDRINUSE :5000` | Kill the old process (`Get-NetTCPConnection -LocalPort 5000` → `Stop-Process`) |
| `Razorpay is not configured` | Expected outside the payment window or without keys — payments are windowed 10:00–11:00 AM IST by design |
| `Payment gateway is not configured` | Set `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET` or stay in dev (mock test gateway auto-activates outside production) |
| OTP email missing | Read it from the labelled dev transport: `GET /api/dev/outbox` |
| Frontend shows `Network Error` | Check `NEXT_PUBLIC_API_URL` in `twiller/.env` and CORS origin `APP_URL` |
| Data disappears on restart | You are on the ephemeral fallback — set `DATABASE_URL` |
