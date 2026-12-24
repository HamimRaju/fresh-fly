# FreshFly Backend — Security Architecture (Step 01 Planning)

**Status:** Plan only. Baseline already in scaffold: validated env (fail-fast, names-only errors), CORS single-origin + credentials, Better Auth trusted origins, secrets never in client. Everything below is the target the Step 02+ phases must meet; nothing here is implemented yet.

## 1. Principles

Server is the only authority (authN/Z, pricing, stock, payment status, ownership). Assume every request body/query is hostile. Fail closed: unknown route/role/state → deny. No secret ever leaves the server (responses, logs, errors, client bundle).

## 2. Transport, CORS, cookies, CSRF

- HTTPS everywhere in production (platform-enforced on Vercel/custom host); HSTS at the platform edge.
- **CORS:** allowlist from env (`CLIENT_URL`, extensible to a list) with `credentials: true`; never `*` with credentials; preflight not cached permissively. (Scaffold already does single-origin — keep, extend carefully.)
- **Cookies:** Better Auth session cookie httpOnly; `Secure` in production; `SameSite=Lax` default — verify Better Auth config at Step 02 and keep Lax/Strict unless a cross-site flow (none planned) requires otherwise.
- **CSRF:** cookie-authenticated mutating endpoints rely on (a) same-site cookie + CORS allowlist and (b) Better Auth's trusted-origin checks for auth endpoints. Any future bearer/header auth would need its own CSRF analysis. State-changing GETs are forbidden (IPN/return handlers excepted: they trigger no state change without verification — see §7).

## 3. Input validation & injection defence

- **zod schemas on every route** (body/query/params): types, ranges, enums, string lengths, BD phone, poisha integers ≥0. Unknown keys stripped or rejected per schema policy (money/role/status fields: reject).
- **Mongoose** queries only via typed models/repositories — no string-built queries, no `$where`, operator-injection guards (`$`-prefixed keys rejected by zod shape), mass-assignment prevented by whitelist DTOs in services (role/status/price/storeId/userId never copied from input).
- File uploads: type allowlist (images/pdf), size caps, server-generated filenames, stored via storage integration (private bucket + signed/served URLs), virus scanning deferred unless threat model grows (recorded as accepted risk for pass 1).

## 4. Authentication & password security

- Passwords hashed by Better Auth (scrypt/bcrypt per its defaults) — never stored/handled by FreshFly code, never logged.
- Server-side password policy in Better Auth config (min length etc.); client rules are UX mirrors only.
- **Rate limiting:** auth endpoints (sign-in/up, reset request/reset, Google callback abuse) per-IP + progressive backoff; generic API limiter; stricter tiers for `/ai/ask` (cost), `/payments/initiate`, uploads, `/contact`, `/newsletter`.
- Reset tokens: single-use, expiring, hashed at rest (Better Auth), generic responses (no account-enumeration), mail only via mail integration.

## 5. Authorization (reminder — normative detail in AUTH doc)

Middleware role gates + service-level ownership on every resource access; admin endpoints deny non-admins even with a valid session; manager scoping by `storeId` from the **session/user record**, never from the request. IDOR-tested (see testing section of roadmap).

## 6. Secrets management

- Single validated source: `config/env.ts` (exists). Required-at-boot secrets fail fast **by name only**.
- Per-environment secrets in the host's secret store (Vercel env / host env), never in repo, never in `.env.example` beyond placeholders (exists), never returned by any endpoint, redacted from logs by the logger.
- Categories: `MONGODB_URI`, `BETTER_AUTH_SECRET` (≥32 chars, enforced), Google OAuth secret, mail API key/SMTP pass, SSLCommerz store password + sandbox/live split, Gemini key, storage credentials, any webhook secrets. Rotation procedure: documented per provider (dual-credential window where supported); SSLCommerz/Better Auth secrets rotate with a maintenance note since sessions/IPN depend on them.

## 7. Payment-specific security

- Client return URLs are **untrusted display hints only**.
- IPN: verify `verify_sign` hash with store password **and** server-to-server validation API (`val_id`); bind `tran_id`, amount (poisha-exact), currency, order state; idempotent, exactly-once transition; reject replays/amount mismatches with alert-level logs (no state change).
- No card data touches FreshFly (hosted gateway only) — PCI scope stays with SSLCommerz.
- Refund endpoint admin-only; refund completion only from gateway confirmation.

## 8. Logging, privacy, abuse prevention

- Structured logs with request ids; **never** log passwords, tokens, cookies, card/gateway secrets, full reset URLs, or request bodies for auth/payment routes. IP/user-id level is enough for forensics.
- PII minimization: admin/manager list endpoints return only fields their role needs; order fulfilment exposes address to the fulfilling store only; exports (CSV) are admin/manager-scoped and audited.
- Abuse: rate limits (§4), payload-size caps/global JSON limit, timeout on outbound provider calls (Gemini/SSLCommerz/mail) with circuit-friendly failures, AI cost guard (per-user daily cap + max tokens), newsletter/contact honeypot-or-captcha *only if abuse appears* (reactive, recorded).
- Headers: platform/Express defaults plus `X-Content-Type-Options`, `Referrer-Policy`, restrictive `Content-Security-Policy` for API responses (helmet or equivalent — dependency decision at Step 02; must not break the Next.js client, which sets its own page CSP).
- Error responses: safe generic messages + stable codes; stack/internal detail server-only.

## 9. Data lifecycle

Account deletion: re-auth → anonymise-or-block per D7; financial records (orders/payments) retained per policy with user link minimised. Backups: Atlas-managed; restore tested before launch. Encryption at rest: Atlas default; TLS in transit to Atlas (`mongodb+srv`).

## 10. Pre-launch security gate (roadmap exit criteria)

Authz matrix tests green; IPN verification tests (valid/tampered/replay/wrong-amount) green; rate-limit smoke tests; CORS/cookie config review in production env; secrets inventory complete with no client exposure; dependency audit (`npm audit`) triaged; showcase/demo routes gated or removed (D6).
