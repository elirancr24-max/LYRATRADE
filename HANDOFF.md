# LyraTrade — Project Handoff
*Context for a new developer or AI assistant picking up this project.*

---

## 1. Project Identity

**LyraTrade** is a file-driven AI trading agent evolving into a multi-tenant SaaS. The core product is a single backend process that manages a long-running AI agent (with persistent memory, brain state, cron jobs, and live broker connections). The SaaS layer adds auth, billing, and multi-user isolation on top without replacing the original single-user model.

**Stack:** Hono (HTTP) + React 19 + TypeScript strict + pnpm workspaces + Supabase (auth + Postgres) + Stripe (billing) + Tailwind v4. All AI inference routes through Vercel AI SDK or Anthropic Agent SDK depending on `ai-provider.json`. File format: ESM only, `.js` extensions in all imports.

**UI language:** Hebrew RTL. All UI strings go through `ui/src/i18n/he.ts`. Do not add English strings to components directly.

**Working directories:**
- Backend: `C:\Users\elira\Desktop\trade\LyraTrade-master`
- Frontend: `C:\Users\elira\Desktop\trade\LyraTrade-master\ui`
- TWA (Android): `C:\Users\elira\Desktop\trade\LyraTrade-master\twa`

---

## 2. Architecture — The 5 Key Facts

1. **Single-engine multi-user.** There is one shared `EngineContext` (see `src/core/types.ts`). It holds one `AgentCenter`, one `AccountManager`, one `Brain`, etc. `userId` is injected per-request via `c.get('auth').userId` from the JWT middleware — not by spawning per-user instances. Background tasks (heartbeat, cron) carry their own userId in the job definition.

2. **Storage abstraction: file vs. supabase.** `STORAGE_BACKEND=file` (default) uses the existing flat-file paths under `data/`. `STORAGE_BACKEND=supabase` routes the same operations through `src/core/storage/supabase/*.ts`. **Never break file mode** — every new storage call must have a file-mode path. The `StorageBackend` interface in `src/core/storage/interfaces.ts` defines the contract; both backends implement it.

3. **Sub-agents = WebChannels, not processes.** The web connector supports sub-channels (configured in `data/config/web-channels.json`). Each sub-channel gets its own `SessionStore` and SSE client map. There are no separate OS processes or worker threads — everything runs in the single Node.js process.

4. **JWT verified locally; role from DB.** In supabase mode, `requireAuth` (`src/connectors/web/middleware/auth.ts`) verifies the JWT using `SUPABASE_JWT_SECRET` without a Supabase round-trip. Role (`free`/`pro`/`enterprise`/`admin`) is read from `billing.plan` and cached in-memory for 5 minutes per userId. Role is **not** embedded in JWT claims — that would go stale on plan upgrade. Call `invalidateRoleCache(userId)` after any plan change.

5. **`Brain.onCommit` is the persistence hook.** Brain state is saved synchronously after every commit via `IBrainStore.saveExport()`. In file mode this writes `data/brain/export.json`; in supabase mode it upserts `brain_states`. No other persistence hooks are needed for brain data.

---

## 3. What's Already Built

### Phase 1 — Auth + JWT + Rate Limiting
- `src/connectors/web/middleware/auth.ts` — JWT middleware, role cache, `requireAuth` export
- `src/connectors/web/middleware/rate-limit.ts` — per-user daily quota (free: 50, pro: 1000, enterprise: 10000, admin: unlimited), `X-Quota-*` response headers
- `src/connectors/web/routes/auth.ts` — signup, signin, magic-link, refresh, signout, GET /me, PUT /profile
- `src/core/env.ts` — Zod-validated env, single source of truth for `process.env`
- `src/core/storage/interfaces.ts` — `StorageBackend`, `IConfigStore`, `ISessionRepository`, `IEventLogStore`, `IBrainStore`, `ICronStore`
- `src/core/storage/file/*.ts` — file implementations: `FileBrainStore`, `FileConfigStore`, `FileCronStore`, `FileEventLogStore`, `FileSessionRepository`
- `src/core/storage/supabase/*.ts` — Supabase implementations: same five stores
- `src/core/storage/factory.ts` — picks file or supabase backend from `STORAGE_BACKEND`
- `src/types/supabase.ts` — hand-written DB type definitions (replace with generated types after `supabase gen types`)
- `supabase/migrations/001_users.sql`, `002_storage.sql`, `003_billing.sql` — DB migrations

### Phase 2 — Billing + Admin
- `src/connectors/web/routes/billing.ts` — GET /status, POST /checkout, POST /portal, POST /webhook (Stripe)
- `src/connectors/web/routes/admin.ts` — GET /metrics, GET /users, PUT /users/:id/role (admin-only)
- `src/domain/billing/quota-sync.ts` — `syncCountersToSupabase()` / `loadCountersFromSupabase()` — persists in-memory rate-limit counters to `billing.messages_used_today`
- `ui/src/pages/BillingPage.tsx` — plan status, upgrade flow, Stripe Checkout redirect
- `ui/src/pages/AdminPage.tsx` — metrics dashboard, user list, plan override
- `ui/src/pages/ReferralPage.tsx` — referral landing page at `/r/:code`
- `ui/src/components/QuotaBanner.tsx` — upsell banner shown when usage >= 80% of quota

### Phase 3 — Email Drip
- `src/domain/email/EmailService.ts` — Resend-backed transactional email sender
- `src/domain/email/drip-cron.ts` — `runDripCampaign()` sends day-1/7/13 onboarding emails; reads from Supabase Auth admin API; no-op in file mode
- `src/domain/email/templates/day1.ts`, `day7.ts`, `day13.ts` — HTML email templates

### Phase 4 — Push Notifications + TWA
- `src/domain/notifications/PushService.ts` — FCM token registry (stored in `push_tokens` table) + send via Firebase Admin SDK; no-op when `FIREBASE_SERVICE_ACCOUNT_JSON` absent
- `src/connectors/web/routes/notifications.ts` — POST /api/notifications/register, DELETE /api/notifications/register
- `twa/bubblewrap.config.json` — TWA config (package `com.openalice.app`, host `app.lyratrade.com`)
- `twa/dev-signing.crt` / `twa/dev-signing.key` — dev keystore for local Android builds

### Auth UI
- `ui/src/pages/auth/LoginPage.tsx`, `SignupPage.tsx`, `EmailVerificationPage.tsx`, `OnboardingPage.tsx`
- `ui/src/contexts/AuthContext.tsx` — JWT storage, auto-refresh, `AuthGuard` component

---

## 4. Database Schema

All tables live in the Supabase `public` schema.

| Table | Key columns |
|---|---|
| `users` | `id` (UUID, FK to auth.users), `name`, `timezone`, `preferred_currency`, `trading_experience`, `onboarding_completed_at` |
| `billing` | `user_id` (PK), `stripe_customer_id`, `plan` (free/pro/enterprise), `subscription_status`, `trial_ends_at`, `messages_used_today`, `messages_reset_at`, `updated_at` |
| `referrals` | `referrer_id`, `referred_id`, `rewarded` (bool), `created_at` |
| `sessions` | `id`, `user_id`, `entries` (JSONB array), `created_at`, `updated_at` |
| `events_log` | `seq` (serial PK), `user_id`, `ts`, `type`, `payload` (JSONB), `caused_by` |
| `user_configs` | `user_id` + `section` (composite PK), `data` (JSONB), `updated_at` |
| `brain_states` | `user_id` (PK), `frontal_lobe`, `persona`, `heartbeat_instructions`, `brain_export` (JSONB), `updated_at` |
| `cron_jobs` | `id`, `user_id`, `definition` (JSONB), `created_at` |
| `push_tokens` | `user_id` + `device_id` (composite PK), `fcm_token`, `created_at` |

---

## 5. API Surface

### Public (no JWT required)
- `POST /api/auth/signup` — register (email + password + optional name + referralCode)
- `POST /api/auth/signin` — returns accessToken + refreshToken
- `POST /api/auth/magic-link` — passwordless OTP email
- `POST /api/auth/refresh` — exchange refresh token
- `POST /api/auth/signout` — invalidate session
- `POST /api/billing/webhook` — Stripe webhook (signature-verified, no JWT)

### Authenticated (Bearer JWT required)
- `GET /api/auth/me`, `PUT /api/auth/profile`
- `GET/POST /api/chat` — streaming SSE chat; **rate-limited by `rateLimitChat` middleware**
- `GET/POST /api/channels` — sub-channel management
- `GET /api/media` — media file access
- `GET/PUT /api/config/*` — config sections
- `GET /api/market-data`, `/api/market-data-v1/*` — market data (opentypebb)
- `GET /api/events`, `POST /api/events/ingest` — event log; ingest uses webhook bearer token, not JWT
- `GET /api/topology` — listener/producer flow graph
- `GET/POST/DELETE /api/cron` — scheduled jobs
- `GET /api/heartbeat/status` — liveness ping
- `GET/POST /api/diary` — diary entries
- `GET/PUT /api/brain` — brain state read/write
- `GET/PUT /api/trading/config`, `GET/POST /api/trading` — account config + trading ops
- `GET /api/dev` — connector dev tools
- `GET /api/tools` — tool registry dump
- `GET /api/agent-status` — current agent state
- `GET /api/news` — news archive
- `GET /api/market` — symbol search
- `GET/PUT /api/persona` — AI persona markdown
- `GET /api/billing/status`, `POST /api/billing/checkout`, `POST /api/billing/portal`
- `GET /api/admin/metrics`, `GET /api/admin/users`, `PUT /api/admin/users/:id/role` — **admin role required**
- `POST/DELETE /api/notifications/register` — FCM token registration

**Tier enforcement points:** `rateLimitChat` middleware (hard quota at 429), `QuotaBanner` component (soft warning at 80%), `billing/status` endpoint (UI reads plan + usage).

---

## 6. Environment Variables

All vars are declared in `src/core/env.ts` and loaded once at startup. Import `env` from there; never access `process.env` directly.

| Variable | Required | Description |
|---|---|---|
| `STORAGE_BACKEND` | No (default: `file`) | `file` for dev/self-hosted, `supabase` for production |
| `SUPABASE_URL` | When supabase mode | Supabase project URL |
| `SUPABASE_ANON_KEY` | When supabase mode | Anon key (used for client-side signout) |
| `SUPABASE_SERVICE_ROLE_KEY` | When supabase mode | Service role key (server-side admin ops) |
| `SUPABASE_JWT_SECRET` | When supabase mode | JWT secret for local token verification |
| `STRIPE_SECRET_KEY` | When billing enabled | Stripe secret key |
| `STRIPE_WEBHOOK_SECRET` | When billing enabled | Stripe webhook endpoint secret |
| `STRIPE_PRICE_PRO` | When billing enabled | Stripe price ID for pro plan |
| `STRIPE_PRICE_ENTERPRISE` | When billing enabled | Stripe price ID for enterprise plan |
| `RESEND_API_KEY` | When email drip enabled | Resend API key for transactional email |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | When push enabled | Firebase service account JSON (stringified) |
| `APP_ORIGIN` | Production | Production app URL (e.g. `https://app.lyratrade.com`) for CORS |
| `WEB_BIND_HOST` | Optional | Defaults to `127.0.0.1`; set to `0.0.0.0` for LAN (add auth first) |

---

## 7. What's Left / Known Gaps

- **assetlinks.json fingerprint:** The TWA at `twa/` uses a dev self-signed cert. Dev cert SHA-256: `AD:CD:92:56:3D:9C:52:1A:1F:5D:E5:A1:3B:89:D4:54:AC:49:58:26:66:9D:40:AF:E7:6A:AB:24:21:EB:13:DA`. For production, replace this fingerprint in `/.well-known/assetlinks.json` with the Play Store signing cert fingerprint from the Google Play Console.

- **WebConnector push fallback:** `WebConnector.send()` does not have `userId` in scope — the SSE client map is keyed by channel ID, not user. When multi-user push from background tasks is needed, `SendPayload` must carry `userId` so the connector can route to the correct SSE stream.

- **Supabase Vault not wired:** `IConfigStore.getPersonalApiKey` / `setPersonalApiKey` currently uses the `user_configs` table as a plaintext workaround. Production should use Supabase Vault (`vault.secrets`) for encrypted personal API key storage.

- **Demo mode endpoint not built:** `/api/demo/chat` (unauthenticated, sandboxed AI response) is referenced in the architecture plan but does not exist yet.

- **`drip-cron.ts` not wired to system cron:** `src/domain/email/drip-cron.ts` exports `runDripCampaign()` but no cron job in `main.ts` calls it on a schedule. Wire it as a daily cron job at startup when `STORAGE_BACKEND=supabase`.

- **`quota-sync.ts` not wired:** `syncCountersToSupabase()` and `loadCountersFromSupabase()` exist but are not called from `main.ts`. Add a 5-minute interval sync and a startup load call.

- **Webhook token admin UI missing** (see `TODO.md`): tokens must be hand-edited in `data/config/webhook.json`.

- **FX/snapshot precision bug** (see `TODO.md`): currency conversion occasionally produces wildly wrong portfolio values. Start at `src/domain/trading/snapshot/service.ts` and `src/domain/trading/fx-service.ts`.

---

## 8. How to Continue Working

```bash
# Install (from repo root)
pnpm install

# Dev mode — backend on port 3002, Vite HMR for UI
pnpm dev

# Type check (do this before every commit — tsup is lenient, tsc catches strict errors)
npx tsc --noEmit          # backend
cd ui && npx tsc --noEmit # frontend

# Unit tests
pnpm test

# e2e
pnpm test:e2e
```

**File mode** (zero config): start with no env vars. Auth middleware sets userId to `"local"` and role to `"admin"`. All routes work. Auth/billing routes return 501/503.

**Supabase mode**: set `STORAGE_BACKEND=supabase` plus the four required Supabase vars. Run migrations in order: `001_users.sql`, `002_storage.sql`, `003_billing.sql`.

When adding a route, copy the pattern from an existing route file in `src/connectors/web/routes/`. Register it in `web-plugin.ts` with `app.route(...)`. Put it after `app.use('/api/*', requireAuth)` unless it is intentionally public.

---

## 9. Code Conventions

- All imports use `.js` extensions (ESM). Example: `import { foo } from './bar.js'`
- No comments unless the WHY is non-obvious. Never comment what the code obviously does.
- Zod for config validation; TypeBox for AI tool parameter schemas.
- `decimal.js` for all financial math — never use `number` for monetary values.
- Hono route pattern: one `createXxxRoutes()` function per file, returns a `Hono` app, mounted in `web-plugin.ts`.
- `c.get('auth')` gives `{ userId, email, role }` inside any route registered after `requireAuth`.
- `NEVER touch src/openclaw/` — that directory is frozen.

---

## 10. Critical Anti-patterns

These were established as hard rules in the architecture plan. Violating them breaks multi-user isolation or billing integrity.

1. **Non-null assert on `userId`** (`ctx.userId!`) — background tasks have no userId. Always branch on `userId` being present or pass it explicitly.
2. **Per-user `EngineContext`** — do not instantiate a second `AgentCenter`, `Brain`, or `AccountManager` per user. Inject userId per-request into the shared instance.
3. **Role embedded in JWT claims** — JWT role goes stale on plan upgrade. Role must always be read from `billing.plan` (cached OK, but source of truth is DB).
4. **Calling Stripe during a chat request** — billing ops (checkout, plan change) are async user-initiated; never block a chat inference path on Stripe API calls.
5. **Sending emails from request handlers** — email (drip, transactional) must go through a background job or queue, not inline in an HTTP response cycle.
6. **Direct `process.env` access** — always import from `src/core/env.ts`. The Zod schema is the single validation point.
7. **Breaking file mode** — every storage branch must work without Supabase. Never add `if (!supabase) throw` in a path that file-mode users hit.
8. **Sub-channels as separate processes** — sub-agents are `WebChannel` configs, not forked processes. Adding them as processes would break the shared `EngineContext` model.
9. **Writing to `src/openclaw/`** — this directory is frozen; changes will be overwritten or cause merge conflicts with upstream.
10. **Force pushing `master` or deleting `dev`/`master` branches** — both branches are protected on GitHub. Use PRs with `--merge` (not `--squash` + `--delete-branch`).
