# Twiller X

Real-time Twitter/X-inspired social media platform with subscription payments, secure authentication, audio tweets, browser notifications, and multilingual support.

> **Live website:** _deployment pending — see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and the final execution report_
> **Backend API:** _deployment pending — health endpoint: `GET /api/health`_

---

## Table of contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [The six mandatory tasks](#the-six-mandatory-tasks)
- [System architecture](#system-architecture)
- [Local installation](#local-installation)
- [Environment variables](#environment-variables)
- [Database configuration](#database-configuration)
- [Testing](#testing)
- [Deployment](#deployment)
- [Known limitations](#known-limitations)
- [Screenshots](#screenshots)
- [Original repository attribution](#original-repository-attribution)
- [License](#license)

## Features

- **Twitter/X dashboard** — pure-black three-column layout (left navigation 275px, feed 600–680px, right sidebar 350px), collapsible to icon rail on tablets and bottom navigation on mobile.
- **Real-time feed** — tweets stream in over Socket.IO; live like/repost/reply/quote/bookmark/view interactions.
- **Authentication** — bcrypt password hashing, JWT + server-side session revocation, Microsoft Edge password login without email OTP, Chrome and other browsers require email OTP, mobile login restricted to 10:00 AM–1:00 PM IST.
- **Login history** — browser, browser version, OS, device type, IP address, session id and authentication method recorded per login, with active-session revocation.
- **Subscriptions** — Free / Bronze ₹100 / Silver ₹300 / Gold ₹1000 with 1 / 3 / 5 / unlimited daily tweets, atomic daily allowance reset at midnight IST.
- **Razorpay payments** — official SDK orders, HMAC-SHA256 signature verification, webhook signature verification, duplicate-payment protection, PDF invoice generation and invoice e-mail delivery.
- **Audio tweets** — email OTP authorization, 5-minute / 100 MB limits, MP3/WAV/M4A/OGG/WebM, real duration parsing via `music-metadata`, posting window 2:00 PM–7:00 PM IST.
- **Browser notifications** — case-insensitive cricket and science keyword detection, in-app notifications, browser `Notification` API via service worker, per-topic preferences.
- **Six languages** — English, Spanish, Hindi, Portuguese, Chinese (Simplified) and French; SMS OTP for five languages, email OTP for French; failed verification retains the previous language.
- **Media** — image upload, video tweets, audio player with speed control and progress scrubbing.
- **Direct messages** — conversation list, real-time message delivery, read receipts.
- **Search & trends** — right-sidebar search with recent searches, trending hashtags, who-to-follow, sample news panel (clearly labelled as demonstration content).

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, Tailwind CSS 4, TypeScript |
| i18n | i18next / react-i18next (6 locale bundles) |
| Realtime | Socket.IO (server) + socket.io-client (browser) |
| Backend | Node.js 24, Express 5, Mongoose 8 |
| Database | MongoDB (Atlas in production, MongoDB Memory Server for tests/local dev fallback) |
| Auth | bcryptjs, jsonwebtoken, server-side sessions |
| Payments | Razorpay official SDK (test mode for demonstrations) |
| Email | Nodemailer (SMTP in production, local dev test transport) |
| SMS | Twilio (production, local dev test transport) |
| Time | Luxon with `Asia/Kolkata` (IST) everywhere |
| Invoices | PDFKit → PDF file + e-mail attachment |
| Testing | Node.js built-in test runner (`node --test`) |

## The six mandatory tasks

All six are implemented and covered by the automated test suite (14 tests, 7 suites):

1. **Subscription plans, Razorpay payments, tweet limits, invoice emails** — plans seeded on startup, order creation restricted to 10:00 AM–11:00 AM IST, HMAC signature + webhook verification, atomic `TweetUsageLimit` allowance, PDF invoice e-mailed to the subscriber.
2. **Forgot password, email/mobile recovery, password generator** — one reset initiation per user per IST calendar day (exact warning text enforced), email or registered-mobile OTP, alphabet-only 16-character secure generator, all sessions revoked after reset.
3. **Login history, browser-based authentication, mobile login restrictions** — UA parsing (Chrome vs Microsoft Edge, mobile vs desktop), login history with browser/OS/device/IP/session, mobile login blocked outside 10:00 AM–1:00 PM IST with exact boundary tests.
4. **Audio tweets, email OTP, file validation, time restrictions** — single-use short-lived upload authorization after email OTP, format/size/duration validation, window enforced at both OTP and upload time (2:00 PM–7:00 PM IST).
5. **Cricket and science keyword browser notifications** — `/cricket/i` and `/science/i` matched case-insensitively on new tweets, saved to the notification centre, emitted to Socket.IO and surfaced through the browser `Notification` API, with per-topic preferences.
6. **Six-language support with email and SMS OTP verification** — language change requires OTP (email for French, SMS for the rest), persisted to `LanguagePreference` and `User.language`, failed OTP retains the previous language.

## System architecture

```
twiller-2.0/
├── backend/                  Express 5 + Socket.IO API (port 5000)
│   ├── app.js                app factory, CORS, rate limit, routes
│   ├── index.js              DB connect, seed-on-empty, HTTP + WS server
│   ├── config.js             env parsing + production secret enforcement
│   ├── seed.js               demo users/tweets/plans/conversations
│   ├── lib/
│   │   ├── time.js           IST windows (payments/mobile-login/audio)
│   │   ├── clock.js          injectable test clock (disabled in production)
│   │   ├── auth.js           JWT + server-side sessions
│   │   ├── otpService.js     OTP issue/verify (email + SMS)
│   │   ├── payment.js        Razorpay SDK + HMAC + test gateway
│   │   ├── invoice.js        PDFKit invoice rendering
│   │   ├── notificationEngine.js  cricket/science keyword fan-out
│   │   ├── mailer.js         Nodemailer + labelled dev test transport
│   │   └── sms.js            Twilio + labelled dev test transport
│   ├── models/               Mongoose schemas (users, tweets, billing, …)
│   ├── routes/               auth, tweets, payments, audio, notifications,
│   │                         language, users, messages, uploads, dev
│   ├── test/suite.test.js    14 automated tests across 7 suites
│   └── .env.example
└── twiller/                  Next.js 15 frontend (port 3000)
    └── src/
        ├── app/              24 routes (home, explore, settings, …)
        ├── components/       TweetCard, TweetComposer, AudioRecorderModal,
        │                     AppShell, Sidebar, RightSidebar, OtpDialog, …
        ├── context/          AuthContext (JWT)
        ├── lib/              api client, i18n provider
        └── locales/          en, es, hi, pt, zh, fr
```

**Data flow:** browser → axios (`Authorization: Bearer <jwt>`) → Express routes → Mongoose → MongoDB; realtime events flow through Socket.IO rooms (`user:<id>`); OTPs and invoices go out through Nodemailer/Twilio (or the clearly labelled local test transport outside production).

## Local installation

Prerequisites: **Node.js ≥ 20** (tested on 24.14.1), npm ≥ 10.

```bash
# 1. Clone and enter the project
git clone https://github.com/YOUR-ACCOUNT/twiller-x.git
cd twiller-x

# 2. Backend
cd backend
npm install
cp .env.example .env        # then fill values (see below)
npm run seed                # optional: demo data (also auto-runs on empty DB)
npm run dev                 # http://localhost:5000

# 3. Frontend (new terminal)
cd ../twiller
npm install
cp .env.example .env        # NEXT_PUBLIC_API_URL=http://localhost:5000
npm run dev                 # http://localhost:3000
```

Open **http://localhost:3000** and click **"🚀 Demo: sign in as @twiller_demo"** (development only — it reads the OTP from the local test transport), or sign in manually with `demo@twillerx.local` / `Demo@1234`.

> If `DATABASE_URL` is not set, the backend automatically starts an **ephemeral local MongoDB** (mongodb-memory-server) — perfect for a quick demo, data is lost on restart. Set `DATABASE_URL` for persistent local data.

## Environment variables

Backend (`backend/.env`) — see [`backend/.env.example`](backend/.env.example):

| Variable | Required in production | Purpose |
|---|---|---|
| `DATABASE_URL` | ✅ | MongoDB connection string (never committed) |
| `JWT_SECRET` | ✅ | Access-token signing secret |
| `SESSION_SECRET` | ✅ | Session token secret |
| `APP_URL` | ✅ | Frontend origin allowed by CORS |
| `SMTP_HOST/PORT/USER/PASS`, `EMAIL_FROM` | ✅ for email OTP + invoices | Nodemailer SMTP |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | ✅ for payments | Razorpay (test mode recommended) |
| `TWILIO_ACCOUNT_SID/AUTH_TOKEN/PHONE_NUMBER` | ✅ for SMS OTP | Twilio |
| `PORT` | — | API port (default 5000) |
| `APP_TIMEZONE` | — | defaults to `Asia/Kolkata` |
| `SEED_DEMO` | — | `true` seeds demo data on empty DB |
| `PAYMENT_WINDOW_START/END`, `MOBILE_LOGIN_START/END`, `AUDIO_WINDOW_START/END` | — | IST windows (defaults 10/11, 10/13, 14/19) |

Frontend (`twiller/.env`):

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend base URL, e.g. `https://twiller-x-api.onrender.com` |

**Production fails fast** if `DATABASE_URL`, `JWT_SECRET`, `SESSION_SECRET`, Razorpay, SMTP or Twilio variables are missing (see `backend/config.js`). Secrets are read from the hosting provider's dashboard only — never from the repository.

## Database configuration

**MongoDB Atlas (production):**

1. Create a free M0 cluster at <https://www.mongodb.com/atlas>.
2. Create a database user with a strong password (Database Access → Add User).
3. Network Access → allow your hosting platform (e.g. `0.0.0.0/0` for Render/Vercel egress, or restrict to known IPs).
4. Copy the connection string: `mongodb+srv://user:pass@cluster.mongodb.net/twiller?retryWrites=true&w=majority`
5. Set it as `DATABASE_URL` in the backend host's environment.
6. Indexes and subscription plans are created automatically:
   - Mongoose schema indexes (`username`, `email`, `conversationId`, `recipient+read`, unique partial `razorpayPaymentId`, …).
   - `ensurePlans()` upserts the four subscription plans on every boot.
   - `seed.js` runs automatically when the database is empty (disable with `SEED_DEMO=false`).

No database credentials are ever exposed to the frontend or committed to Git.

## Testing

```bash
cd backend
npm test          # node --test test/suite.test.js
```

Current result: **14 tests passing, 7 suites, 0 failures** (~15 s).

The suite uses an isolated injectable test clock (`setTestClock`, disabled when `NODE_ENV=production`) plus MongoDB Memory Server, and verifies:

- exact boundary instants for all IST windows (09:59:59 / 10:00:00 / 12:59:59 / 13:00:00 for mobile login; 09:59:59 / 10:00 / 10:59:59 / 11:00 for payments; 13:59:59 / 14:00 / 19:00 for audio);
- Razorpay HMAC signature accept/reject, duplicate webhook and duplicate payment protection, invoice PDF + e-mail;
- one-password-reset-per-IST-day rule with the exact warning message;
- alphabet-only 16-character password generator;
- concurrent posting against the atomic daily allowance;
- Chrome OTP vs Edge no-OTP login, mobile login rejection outside the window;
- audio OTP authorization, upload validation and window enforcement;
- cricket/science keyword notification fan-out and deduplication;
- six-language OTP flows with previous-language retention on failure.

## Deployment

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** for the full Render + Vercel walkthrough. Summary:

- **Backend → Render (or Railway/Fly.io):** root `backend/`, build `npm install`, start `npm start`, health check `GET /api/health`, env vars from the table above, persistent disk (or Cloudinary) for `uploads/`.
- **Frontend → Vercel:** root `twiller/`, framework Next.js, build `npm run build`, env `NEXT_PUBLIC_API_URL=<backend-url>`.
- **CI:** GitHub Actions workflow runs the backend test suite and a frontend production build on every push to `main`; a failed check blocks the deploy.

## Known limitations

- **Local file storage** — audio/images are stored on the backend filesystem (`uploads/`). Production should mount a persistent disk or move to Cloudinary/S3 (Cloudinary variables are already scaffolded in `.env.example`).
- **Browser/device detection** relies on User-Agent headers, which can be spoofed — this is explicitly surfaced in the UI and is not a strong security boundary.
- **SMS delivery** requires a verified Twilio number and, in some regions, verified caller IDs; outside production the SMS goes to the labelled local test transport.
- **Razorpay** runs in test mode for demonstrations; live payments require explicit authorization and live keys.
- **News panel** shows clearly labelled sample content — no external news provider is integrated.
- **Push notifications** use the Web Notification API (page must be open); full Web Push (VAPID) with service-worker push is scaffolded but not wired to a push service.
- **`mongodb-memory-server` fallback** is for local demos only — set `DATABASE_URL` in production.
- **Free-tier hosting** suspends after inactivity; first request may take 30–60 s to wake.

## Screenshots

Screenshots can be captured from the local demo (see `docs/screenshots/` once added):

1. Login page with one-click demo sign-in
2. Home dashboard (three-column X layout)
3. Tweet composer with audio recorder modal
4. Premium plans + payment window notice
5. Notifications with cricket/science preferences
6. Language settings with OTP verification
7. Login history with browser/device details

## Original repository attribution

This project extends **[BitHeadmr/twiller-2.0](https://github.com/BitHeadmr/twiller-2.0)** (original source repository, preserved as the `upstream` remote). All original authorship is credited to that repository; Twiller X adds the backend API, the six mandatory features and the redesigned dashboard.

## License

The original repository ships **without an explicit license file**, which under default copyright means no redistribution permission was granted by the original author. This repository therefore does not yet declare a license; adding one requires confirmation from the original copyright holder. See the execution report for status.
