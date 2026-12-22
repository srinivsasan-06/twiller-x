# Feature Completion Checklist — Twiller X

Legend: [x] implemented + tested · [~] implemented, manual verification pending · [ ] not started

## Mandatory task 1 — Subscriptions, Razorpay, tweet limits, invoices

- [x] Four plans: Free ₹0/1, Bronze ₹100/3, Silver ₹300/5, Gold ₹1000/unlimited (seeded idempotently)
- [x] Payment window 10:00–11:00 AM IST enforced at order creation and verification (exact boundary tests: 09:59:59 blocked, 10:00 allowed, 10:59:59 allowed, 11:00 blocked)
- [x] Exact warning: "Payments are allowed only between 10:00 AM and 11:00 AM IST."
- [x] Official Razorpay SDK order creation (test mode supported)
- [x] HMAC-SHA256 signature verification (valid accepted, tampered rejected — tested)
- [x] Webhook signature verification + idempotency (duplicate event ignored — tested)
- [x] Duplicate payment detection (`409`) — tested
- [x] Atomic concurrent daily tweet allowance (`TweetUsageLimit` findOneAndUpdate; 20 parallel posts → exactly `limit` succeed — tested)
- [x] Midnight IST reset of daily counters
- [x] PDF invoice (PDFKit) generated, stored, e-mailed with attachment — tested
- [x] Downgrade to Free/Bronze/Silver without payment
- [x] Payment history + invoice download UI (`/premium`, `/subscription`, `/payment/history`)

## Mandatory task 2 — Forgot password, email/mobile recovery, password generator

- [x] Identifier = email **or** registered mobile
- [x] Email OTP (email identifier) / SMS OTP (phone identifier)
- [x] **Once per IST calendar day** — exact message "You can use this option only one time per day." (second attempt same day → 429, tested)
- [x] Alphabet-only 16-character secure generator (`generate:true`), tested for length + alphabet-only + uniqueness of characters
- [x] Password update hashes with bcrypt (cost 12)
- [x] All sessions revoked after reset — tested
- [x] 15-minute single-use reset token
- [x] UI: `/forgot-password` → OTP → new password or generate

## Mandatory task 3 — Login history, browser auth, mobile login restrictions

- [x] Microsoft Edge detected before Chrome → password login **without** email OTP — tested
- [x] Chrome/other → email OTP required — tested (401 without OTP)
- [x] Mobile login window 10:00 AM–1:00 PM IST with exact message (boundaries 09:59 blocked, 10:00 allowed, 12:59:59 allowed, 13:00 blocked — tested)
- [x] Login history records browser, version, OS, device, IP, sessionId, authMethod, login time, current-session flag — tested
- [x] Active session listing + revocation (logout invalidates JWT via server-side session — tested)
- [x] User-Agent spoofing disclaimer surfaced in UI
- [x] UI: `/settings/login-history`, `/settings/security`

## Mandatory task 4 — Audio tweets, email OTP, file validation, time restrictions

- [x] Window 2:00 PM–7:00 PM IST enforced at **OTP issue, authorization and upload** (13:59:59 blocked with exact message, 14:00 allowed, 19:00 blocked — tested)
- [x] Exact message: "Audio tweets can be posted only between 2:00 PM and 7:00 PM IST."
- [x] Email OTP → single-use, 10-minute upload authorization JWT — tested (replay rejected)
- [x] Format allow-list MP3/WAV/M4A/OGG/WebM (extension + MIME) — tested rejection
- [x] Size limit 100 MB, duration limit 5 minutes
- [x] Real duration parsed with `music-metadata`; corrupted file rejected — tested
- [x] UI: composer audio button → recorder/upload modal → OTP dialog → player with speed + progress

## Mandatory task 5 — Cricket & science keyword browser notifications

- [x] Case-insensitive `/cricket/i` and `/science/i` matching on new tweets — tested
- [x] Notification persisted (recipient, actor, type, title, body, link)
- [x] Per-user preferences: browser/cricket/science toggles
- [x] Deduplication via `deliveredKeys` — tested (same tweet not double-notified)
- [x] Socket.IO `notification:new` + `browser:notify` events
- [x] Browser `Notification` API shown only after user gesture (permission request)
- [x] Service worker (`/sw.js`) notification click → focus + navigate
- [x] UI: `/notifications` with unread badge, preferences panel

## Mandatory task 6 — Six-language support with email and SMS OTP

- [x] Languages: English, Spanish, Hindi, Portuguese, Chinese (Simplified), French
- [x] SMS OTP for en/es/hi/pt/zh to the registered phone (tested)
- [x] **Email OTP for French** (tested)
- [x] Missing phone → clear error directing user to add it in Settings (tested)
- [x] Failed OTP retains previous language (`retainedPrevious`) — tested
- [x] Persistence: `LanguagePreference` + `User.language`; applied across sessions/devices on login
- [x] UI: `/settings/language`, full locale bundles for all six languages, live switch after verification

## Dashboard / platform

- [x] Twitter/X three-column layout, pure-black palette, responsive (desktop 3-col, tablet icon rail, mobile bottom nav)
- [x] Feed with For you/Following tabs, cursor pagination, live `tweet:new`
- [x] Tweet composer: 280 chars, image upload, emoji, poll, visibility selector, usage indicator
- [x] Tweet actions: like/repost/reply/quote/bookmark/copy link/edit/delete
- [x] Profile, explore/search/trends, bookmarks, notifications, messages (real-time), settings
- [x] Right sidebar: search + recents, premium panel, trends, sample news, who-to-follow
- [x] 14/14 automated tests passing; frontend production build passing (24 routes)

## Remaining / pending

- [ ] Public deployment (blocked on GitHub/Vercel/Render authentication)
- [ ] Live Razorpay/SMTP/Twilio credentials (blocked on provider accounts)
- [ ] Cloudinary/object-storage wiring for media (env schema ready)
- [ ] Browser screenshot capture for README
- [ ] Branch-protection status checks on the new repository
