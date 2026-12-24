# FreshFly — External Integrations Architecture (Step 01 Planning)

**Status:** Mixed implementation/planning. Better Auth and SSLCommerz are implemented in their owning phases; Phase 8 adds the minimal Gemini support topic selector in `src/integrations/gemini/client.ts`. Mail, storage, Google OAuth readiness, and other proposed provider flows remain future work. **Keys/secrets remain server-only** in `config/env.ts`; outbound provider calls have timeouts and safe failures.

## 1. Better Auth (identity backbone)

- **Surface:** `src/integrations/better-auth` wrapping the existing scaffold instance (`src/lib/auth.ts` today: MongoDB adapter on the shared driver client, email+password on, secret/baseURL/trustedOrigins from env).
- **Step 02 additions:** `role` + `storeId` additional fields (`input:false`), Google social provider, password-reset mail hook wired to the mail integration, session cookie flags review, rate-limit config.
- **Consumers:** `authenticate`/`authorize` middlewares + user service (role changes). Client uses `better-auth/react` (already in the client) — no FreshFly endpoints duplicate auth behaviour.

## 2. Google OAuth

- Server config only: client id/secret in env; redirect URI = `BETTER_AUTH_URL/api/auth/callback/google` registered in Google console.
- Account linking: same-email Google vs password accounts follow Better Auth defaults (verify implicit-linking policy at Step 02 — security-relevant, don't hand-roll).
- Failure mode today: client shows "Google sign-in unavailable" — acceptable pre-launch state; becomes a launch-gate item, not a blocker for other phases.

## 3. Mail (password reset + transactional)

- One `integrations/mail` interface: `sendPasswordReset`, `sendOrderConfirmation`, `sendSupportUpdate`… Provider (transactional API recommended, D3) implements it; templates live with the integration.
- Reset mail links to the **client** `/reset-password?token=…` (page exists as UI shell). Order mails send only after server-side state exists (never from client-triggered fake checkout).
- Deliverability basics: verified sending domain/SPF-DKIM at provider, no secrets in templates, failures logged + retryable, reset-request endpoint always responds generically.

## 4. SSLCommerz (payments)

- **Surface:** `integrations/sslcommerz` client: initiate session, query/validate transaction (`val_id`), refund initiation, IPN signature verification helpers.
- **Flow:** `POST /payments/initiate` (server, from order) → browser redirect to gateway → return endpoints (display only) → **IPN** (authority; verify sign + validation API, idempotent transition) → confirmation page fetches order status.
- **Environments:** sandbox store first through the whole payments phase; live credentials swapped via env at launch gate (D9). Callback/IPN URLs derived from `BETTER_AUTH_URL`-style server base env (new `SERVER_URL`/`API_BASE_URL` var to add in Step 02 — must be publicly reachable for IPN; Vercel/host dependent).
- **Tests:** contract fixtures for initiate/validate/refund payloads; IPN tests use recorded/synthetic payloads against fakes — CI never calls the real gateway.

## 5. Gemini (Phase 8 support assistant only)

- **Surface:** `integrations/gemini/client.ts`, called by `modules/ai`; `GEMINI_API_KEY` is server-only and sent as a request header, never logged or returned.
- **Grounding:** only a small candidate set of active products from verified stores, configured delivery settings when relevant, explicitly selected caller-owned order summary, and fixed policy facts are supplied. Gemini returns only an enum intent and catalogue refs; strict validation rejects extra fields and the server composes the final answer using allow-listed values.
- **Guardrails:** 10 atomic persisted provider requests per user/UTC day, 30/IP/minute on `/ai/ask`, 128 max output tokens, bounded prompt/context, eight-second timeout, generic human-support fallback. No tools/function calls or DB/mutation access. Sensitive and uncertain requests escalate.
- **Not implemented in Phase 8:** meal plans, shopping lists, nutrition advice, general grocery advice, recommendations, or AI-driven writes.

## 6. Image/file storage

- `integrations/storage` interface; S3-compatible bucket recommended (D4) — local disk is incompatible with serverless/Vercel.
- Flows: product images (manager), store logo/cover, avatars, support attachments. Server validates type/size, generates keys, stores metadata (URL/key) on the record. Public-read bucket for catalogue images vs signed URLs for support attachments — decide per asset class at Step 02.
- This replaces today's Unsplash hotlinks (audit risk) — catalogue seed data migrates to stored assets during the catalogue phase.

## 7. Frontend↔backend transport (for completeness)

Next.js client → `NEXT_PUBLIC_API_BASE_URL` (already the client's auth base) with credentials for cookie sessions; domain calls go to `${base}/api/v1/...` via the future typed client. No DB access from the client, ever; no provider keys in the client bundle (only public env like the API base and Google *client* id if a flow ever needs it — Better Auth redirect flow doesn't).

## 8. Integration readiness checklist (launch gates)

Google provider live + callback verified · mail domain verified + reset mail end-to-end (request → inbox → `/reset-password` → login) · SSLCommerz sandbox end-to-end incl. IPN + refund test, then live creds + IPN URL reachable · Gemini key with quota/cost alerts · storage bucket + upload/read flows · all secrets present in production env inventory, none in repo/client.
