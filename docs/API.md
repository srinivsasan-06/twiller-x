# API Documentation — Twiller X

Base URL (local): `http://localhost:5000`
All responses are JSON. Authenticated routes require `Authorization: Bearer <jwt>`.
Errors: `{ "error": "<message>" }` with an appropriate HTTP status.

- **Health:** `GET /api/health` → `{ "status": "ok", "time": ISO }`
- **Root:** `GET /` → service banner

---

## Auth — `/api/auth`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/register` | — | `{email, username, displayName, password, phone?}` → `201 {user}` (bcrypt, free plan + notification prefs created) |
| POST | `/login` | — | `{identifier, password}` (email/username/phone). **Microsoft Edge** → `{token, user}` immediately. **Other browsers** → `{requiresOtp, destination, method}` + email OTP. **Mobile UA outside 10:00–13:00 IST** → `403` with exact window message |
| POST | `/verify-login-otp` | — | `{identifier, code}` → `{token, user, sessionId, browser}` |
| POST | `/logout` | ✅ | revokes current session, marks login-history logout |
| GET | `/me` | ✅ | `{user}` (no password hash) |
| PATCH | `/me` | ✅ | update `displayName, bio, location, website, avatar, coverImage, privateAccount, …` |
| GET | `/login-history` | ✅ | last 100 logins with browser/version/OS/device/IP/sessionId/authMethod/current flag + detection disclaimer |
| GET | `/sessions` | ✅ | active sessions |
| DELETE | `/sessions/:sessionId` | ✅ | revoke a session |
| POST | `/forgot-password` | — | `{identifier}` (email or phone). **One initiation per user per IST day** → `429 "You can use this option only one time per day."` Returns masked destination + channel |
| POST | `/verify-reset-otp` | — | `{identifier, code}` → `{resetToken}` (15 min) |
| POST | `/reset-password` | — | `{resetToken, newPassword}` or `{resetToken, generate: true}` → alphabet-only 16-char password; revokes all sessions |

## Tweets — `/api/tweets`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | optional | feed; `?tab=following&q=&hashtag=&author=&limit=&cursor=` → `{items, nextCursor}` |
| GET | `/trending` | — | top hashtags (7 days) → `{items:[{hashtag, posts, category}]}` |
| GET | `/bookmarks` | ✅ | bookmarked tweets |
| GET | `/usage/me` | ✅ | `{planKey, planName, limit, unlimited, used, remaining, resetsAtIST, istDate}` |
| GET | `/:id` | optional | `{tweet, replies}` |
| POST | `/` | ✅ | create tweet `{content?, image?, video?, audio?, audioDuration?, audioCaption?, poll?, replyTo?, quoteOf?, visibility?}`; consumes atomic daily allowance (`403` + usage at limit); audio outside 14:00–19:00 IST → `403` with exact message; emits `tweet:new` |
| PATCH | `/:id` | ✅ | author-only edit |
| DELETE | `/:id` | ✅ | author-only; cascades likes/reposts/bookmarks/replies |
| POST | `/:id/like` · `/repost` · `/bookmark` | ✅ | toggle engagement |
| POST | `/:id/reply` · `/quote` | ✅ | consumes allowance |
| POST | `/:id/view` | — | increments view count |

## Subscriptions & payments — `/api/subscriptions` (also mounted at `/api/payments`)

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/plans` | — | Free ₹0/1, Bronze ₹100/3, Silver ₹300/5, Gold ₹1000/unlimited + `gatewayMode` + `paymentWindow {allowed, message}` |
| GET | `/current` | ✅ | `{subscription, usage}` |
| POST | `/downgrade` | ✅ | `{planKey: free|bronze|silver}` (no payment) |
| POST | `/create-order` | ✅ | **Only 10:00–11:00 IST** (else `403` + exact message) → `{orderId, amount, currency, keyId, paymentId, gatewayMode}` (Razorpay SDK or labelled test gateway) |
| POST | `/verify` | ✅ | `{razorpay_order_id, razorpay_payment_id, razorpay_signature}` — HMAC-SHA256 verified; duplicate payment → `409`; outside window → `403`; creates subscription (30 days), PDF invoice, e-mails invoice |
| POST | `/webhook` | signature | `x-razorpay-signature` HMAC verified, idempotent by event id |
| GET | `/history` | ✅ | `{items: payments, invoices}` |

**Invoices:** `GET /api/invoices/:id` → PDF attachment (owner only).

## Audio — `/api/audio`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/availability` | — | `{allowed, message, maxDurationSeconds:300, maxSizeBytes:104857600, supportedFormats}` |
| POST | `/send-otp` | ✅ | email OTP for upload authorization (masked destination) |
| POST | `/verify-otp` | ✅ | `{code}` → `{authorization}` single-use JWT, 10 min |
| POST | `/upload` | ✅ + authz | multipart `file` + `authorization`; re-checks window; validates extension/MIME/size; parses real duration; → `{url, duration, size, mimeType, caption}` |

## Notifications — `/api/notifications`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | ✅ | `{items, unreadCount}` |
| POST | `/read` | ✅ | `{id?}` mark read |
| GET/PATCH | `/preferences` | ✅ | `browserNotifications, cricketNotifications, scienceNotifications, permissionStatus` |
| GET | `/availability` | ✅ | availability snapshot |

Socket.IO events: `tweet:new`, `notification:new`, `browser:notify`, `message:new` (room `user:<id>`).

## Language — `/api/language`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/current` | ✅ | `{language, preference, available}` (en/es/hi/pt/zh/fr) |
| POST | `/send-otp` | ✅ | `{language}` — **SMS OTP** for en/es/hi/pt/zh, **email OTP** for fr; masked destination |
| POST | `/verify-otp` | ✅ | `{language, code}` → applied; failure keeps previous language (`retainedPrevious: true`) |

## Users — `/api/users`

`GET /suggestions`, `GET /search?q=`, `GET /news` (sample content), `GET /:username` (profile + followers/following + tweets), `POST /:id/follow`, `GET /:username/followers|following`, `PATCH /me/phone`.

## Messages — `/api/messages`

`GET /conversations`, `GET /:conversationId` (marks read), `POST /` `{recipientId, text}` (emits `message:new`).

## Uploads — `/api/uploads`

`POST /media` (auth) multipart `file` → image (JPG/PNG/GIF/WebP ≤ 10 MB) → `{url}` served from `/uploads/...`.

## Development-only — `/api/dev` (404 in production)

| Method | Path | Description |
|---|---|---|
| GET | `/outbox` | local test transport: recent e-mails + SMS, clearly labelled "not delivered to real inboxes" |
| POST | `/mock-payment` | `{orderId}` → HMAC-signed mock confirmation (verified by the real `/verify` route; no real money) |

## Legacy compatibility (original repo contract)

`POST /register`, `GET /loggedinuser`, `PATCH /userupdate/:email`, `POST /post`, `POST /like/:tweetid`, `POST /retweet/:tweetid` — preserved for backward compatibility.
