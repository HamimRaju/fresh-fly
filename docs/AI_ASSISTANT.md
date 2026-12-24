# AI Assistant — Google Gemini (Fresh Fly)

> **Phase 8 implementation:** a narrow support assistant is available at `POST /api/v1/ai/ask`. The Gemini key is **backend-only** (`FreshFly-server` env); the browser calls Fresh Fly's API, never Google directly. Meal plans, shopping lists, recommendation APIs, and general nutrition/grocery advice remain unimplemented.

## Architecture
`POST /api/v1/ai/ask` → active customer auth → IP rate limit + persistent 10-request/user/UTC-day quota → server fetches minimal relevant verified data → Gemini selects a supported topic/reference → response schema and references validated → Fresh Fly server composes the final answer from trusted data. The model cannot provide final prose or invoke tools/mutations.

## Capabilities (mandatory)
- Active product and availability lookup from catalogue records belonging to verified stores.
- Configured delivery fee/coverage lookup.
- Safe status summary for an explicitly selected order owned by the caller.
- Fixed support/payment policy facts. Sensitive, unsupported, or uncertain requests go to human support.
- No order/payment/inventory/refund/account/role/security actions; no meal plan or shopping-list generation.

## Catalogue context
Server-side search considers active products in verified stores and returns only safe fields (name, unit, integer poisha price, available quantity, store name). Product suggestions must reference a returned server-side candidate; unrecognized model references are discarded. Descriptions/nutrition, user identity, address, email, phone, payment references, and ticket conversations are not sent to Gemini.

## Loading & error handling
No frontend support UI is included in Phase 8. Backend provider timeout, missing key, invalid model selection, unsupported questions, or uncertain results return a generic human-support escalation; raw provider errors are never returned or logged.

## Quota & cost management
Server-side model is selected by `GEMINI_MODEL` (default `gemini-2.5-flash`); `GEMINI_API_KEY` remains a server secret. Per-user quota is 10 provider requests per UTC day and is incremented atomically before provider use; per-IP rate limit is also applied. User text is bounded, email/phone/credentials/payment numbers redacted, only the latest user message is sent, and provider output is capped at 128 tokens. No caching or transcript persistence.

## Prompt-injection and authority boundaries
- User messages and catalogue labels are treated as untrusted data; system instructions are fixed and supplied separately.
- Gemini receives no function/tool definitions and cannot query the database or call Fresh Fly mutation APIs.
- The provider returns only an enum intent and candidate references. Strict output validation rejects extra keys/free-form instructions; the API answer is assembled from allow-listed server data and fixed policy text.
- Refunds, chargebacks, payment disputes/failures, order changes/cancellations, and account-security requests bypass Gemini and escalate to human support.
