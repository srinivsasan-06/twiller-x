# Deployment Guide — Twiller X

Target topology:

```
Browser ──HTTPS──> Vercel (Next.js frontend, twiller/)
        ──HTTPS+WS──> Render (Express + Socket.IO backend, backend/)
                           └──> MongoDB Atlas
                           └──> SMTP / Twilio / Razorpay
```

## 0. Prerequisites

- GitHub repository `twiller-x` (public) with CI on `main`
- MongoDB Atlas cluster (see [DATABASE.md](DATABASE.md))
- Razorpay **test** keys (Settings → API Keys)
- SMTP credentials (Gmail app password, Brevo, SES, …)
- Twilio account (or use the labelled dev transport for demos)

## 1. Backend on Render

1. Render → **New → Web Service** → connect the `twiller-x` repo.
2. Settings:
   - **Root directory:** `backend`
   - **Runtime:** Node
   - **Build command:** `npm install`
   - **Start command:** `npm start`
   - **Instance:** Free (or Starter for always-on WebSockets)
3. **Health Check Path:** `/api/health`
4. Environment → **Secret Files** or key/value entries:

   | Key | Value |
   |---|---|
   | `DATABASE_URL` | Atlas connection string |
   | `JWT_SECRET` | long random string |
   | `SESSION_SECRET` | long random string |
   | `APP_URL` | `https://twiller-x.vercel.app` |
   | `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `EMAIL_FROM` | SMTP provider |
   | `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | Razorpay **test** keys |
   | `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_PHONE_NUMBER` | Twilio |
   | `SEED_DEMO` | `true` (first boot) |

5. **Persistent disk (uploads):** Render → Disks → create disk, mount at `/opt/render/project/src/uploads` (or set `UPLOAD_DIR`). Without a disk, move media to Cloudinary (`CLOUDINARY_*` variables are already supported by the env schema).
6. **WebSockets:** enabled by default on Render; Socket.IO falls back to polling if the proxy blocks WS.
7. **Razorpay webhook:** Razorpay Dashboard → Webhooks → `https://<backend>/api/payments/webhook`, events `payment.captured`, `payment.failed`, `order.paid`, secret = `RAZORPAY_WEBHOOK_SECRET`.

**Health check after deploy:** `curl https://<backend>/api/health` must return `{"status":"ok"}`.

> Render free tier sleeps after 15 min idle — first request takes ~30–60 s. Socket.IO clients auto-reconnect.

## 2. Frontend on Vercel

1. Vercel → **Add New → Project** → import `twiller-x`.
2. Settings:
   - **Framework preset:** Next.js (auto-detected)
   - **Root directory:** `twiller`
   - **Build command:** `npm run build` (default)
   - **Output directory:** `.next` (default)
3. Environment variables:
   - `NEXT_PUBLIC_API_URL=https://<backend>` (no trailing slash)
4. Deploy. The app must be reachable at `https://twiller-x.vercel.app` (or the assigned URL).
5. **CORS:** set backend `APP_URL` to the exact Vercel origin and redeploy the backend.

**SPA/route note:** the app uses Next.js App Router (server-rendered), so no SPA rewrites are required; `next.config.ts` already rewrites `/uploads/*` to the backend.

## 3. Continuous deployment

`.github/workflows/ci.yml` runs on every push to `main`:

1. backend: `npm ci` → `npm test` (14 tests)
2. frontend: `npm ci` → `npm run build` (type-check + lint + prerender)

Vercel and Render are connected to the same repo and redeploy on push; a failed CI check should be required in branch protection so a broken build never replaces a working deployment (**enable: Settings → Branches → require status checks before merging**).

## 4. Production checklist

- [ ] HTTPS on both services (Render + Vercel default)
- [ ] `NEXT_PUBLIC_API_URL` points at the deployed backend (never localhost)
- [ ] `APP_URL` = exact frontend origin (CORS)
- [ ] Socket.IO connects over WSS (test in DevTools → Network → WS)
- [ ] `NODE_ENV=production` → test clock, dev outbox and mock-payment endpoints are disabled (enforced in code)
- [ ] Razorpay webhook URL registered + signature verified
- [ ] Uploads persist across restarts (disk or Cloudinary)
- [ ] Browser notifications work on HTTPS (secure context)
- [ ] Microphone recording prompts for permission (HTTPS secure context)
- [ ] Hard refresh on `/settings/language` etc. returns 200 (Next App Router handles this)
- [ ] `DATABASE_URL` set → no mongodb-memory-server in production
- [ ] Secrets only in host env vars, never in Git (scan before push)

## 5. Costs / free tiers

| Service | Free tier | Limits to know |
|---|---|---|
| Vercel | Hobby (free) | non-commercial use, 100 GB bandwidth/mo |
| Render | Free web service | sleeps after 15 min, 512 MB RAM, no persistent disk on free |
| MongoDB Atlas | M0 (free) | 512 MB storage, shared |
| Razorpay | pay-as-you-go | test mode is free; live fees per transaction |
| Twilio | trial credit | trial accounts can only verify own number; needs upgrade for real SMS |

Paid upgrades are **not** purchased without explicit approval.
