import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "../../config/env.js";
import { ApiError } from "../../common/api-error.js";
import { logger } from "../../utils/logger.js";

/**
 * SSLCommerz V4 client (Phase 4) — the ONLY module that talks to the gateway.
 *
 * Sandbox-only SSLCommerz V4 client:
 * - Initiate: POST sandbox /gwprocess/v4/api.php (form-urlencoded),
 *   returns `GatewayPageURL` on `status=SUCCESS`.
 * - Order validation: GET sandbox /validator/api/validationserverAPI.php
 *   ?val_id&store_id&store_passwd&format=json → status VALID|VALIDATED|…
 * - IPN signature: `verify_sign = md5(store_passwd + concat(field values in
 *   verify_key order))`.
 *
 * The implementation hard-codes sandbox endpoints and fails closed unless
 * `SSLCOMMERZ_SANDBOX=true`. The field is a safety gate, not a live-mode switch.
 * Credentials come from server env and are never logged or returned. Tests
 * inject a fake implementing `SslCommerzClient` — CI never calls the gateway.
 */

export interface InitiateSessionInput {
  tranId: string;
  amountPoisha: number;
  currency: "BDT";
  successUrl: string;
  failUrl: string;
  cancelUrl: string;
  ipnUrl: string;
  customer: { name: string; email: string; phone: string; address1: string; city: string; postcode?: string; country?: string };
  shipping: { name: string; address1: string; city: string; postcode?: string; country?: string };
  productNames: string[];
  itemCount: number;
  valueA?: string;
  valueB?: string;
}

export interface InitiateSessionResult {
  gatewayPageUrl: string;
  sessionKey: string | null;
}

export interface ValidationResult {
  status: string;
  tranId: string | null;
  valId: string | null;
  /** Gateway amount string in taka, e.g. "103.00". */
  amount: string | null;
  currency: string | null;
  bankTranId: string | null;
  cardBrand: string | null;
  riskLevel: string | null;
  raw: Record<string, unknown>;
}

export interface SslCommerzClient {
  isConfigured(): boolean;
  initiateSession(input: InitiateSessionInput): Promise<InitiateSessionResult>;
  validateTransaction(valId: string): Promise<ValidationResult>;
  verifyIpnSignature(payload: Record<string, string>): boolean;
}

/** Integer poisha → taka decimal string ("103.00") — no float money math. */
export function poishaToTakaString(amountPoisha: number): string {
  const p = Math.floor(amountPoisha);
  const taka = Math.floor(p / 100);
  const poisha = p - taka * 100;
  return `${taka}.${String(poisha).padStart(2, "0")}`;
}

/** Taka decimal string → integer poisha. Returns null on malformed input. */
export function takaStringToPoisha(amount: string): number | null {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount.trim());
  if (!m) return null;
  const taka = Number(m[1]);
  const poisha = Number((m[2] ?? "0").padEnd(2, "0"));
  const result = taka * 100 + poisha;
  return Number.isSafeInteger(result) ? result : null;
}

/**
 * Official IPN signature: md5(store_password + values of the fields named in
 * `verify_key`, concatenated in that order). Constant-time comparison.
 */
export function computeVerifySign(payload: Record<string, string>, storePassword: string): string {
  const keys = (payload.verify_key ?? "").split(",").map((k) => k.trim()).filter(Boolean);
  let concat = "";
  for (const key of keys) concat += payload[key] ?? "";
  return createHash("md5").update(storePassword + concat).digest("hex");
}

export function verifyIpnSignatureWith(payload: Record<string, string>, storePassword: string): boolean {
  const given = (payload.verify_sign ?? "").trim().toLowerCase();
  const keys = (payload.verify_key ?? "").split(",").map((key) => key.trim()).filter(Boolean);
  if (!given || !storePassword || keys.length === 0 || new Set(keys).size !== keys.length) return false;
  const expected = computeVerifySign(payload, storePassword);
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Unique gateway transaction id (≤30 chars per SSLCommerz spec). */
export function generateTranId(now = Date.now()): string {
  const rand = randomBytes(6).toString("hex").toUpperCase();
  return `FF${now.toString(36).toUpperCase()}${rand}`.slice(0, 30);
}

const REQUEST_TIMEOUT_MS = 15_000;
export const SSL_COMMERZ_MIN_AMOUNT_POISHA = 1_000;

export interface SslCommerzRuntimeConfig {
  storeId?: string;
  storePassword?: string;
  sandbox: boolean;
}

export class HttpSslCommerzClient implements SslCommerzClient {
  private readonly runtime: SslCommerzRuntimeConfig;

  constructor(
    runtime: SslCommerzRuntimeConfig = {
      storeId: env.SSLCOMMERZ_STORE_ID,
      storePassword: env.SSLCOMMERZ_STORE_PASSWORD,
      sandbox: env.SSLCOMMERZ_SANDBOX === "true",
    },
    private readonly request: typeof fetch = fetch,
  ) {
    this.runtime = runtime;
  }

  isConfigured(): boolean {
    return this.runtime.sandbox && Boolean(this.runtime.storeId && this.runtime.storePassword);
  }

  private requireCredentials(): { storeId: string; storePassword: string } {
    if (!this.isConfigured()) {
      throw ApiError.internal("Payment gateway is not configured");
    }
    return { storeId: this.runtime.storeId!, storePassword: this.runtime.storePassword! };
  }

  verifyIpnSignature(payload: Record<string, string>): boolean {
    if (!this.isConfigured()) return false;
    return verifyIpnSignatureWith(payload, this.runtime.storePassword!);
  }

  async initiateSession(input: InitiateSessionInput): Promise<InitiateSessionResult> {
    if (!Number.isSafeInteger(input.amountPoisha) || input.amountPoisha < SSL_COMMERZ_MIN_AMOUNT_POISHA) {
      throw ApiError.validation("Payment amount is below the SSLCommerz minimum");
    }
    const { storeId, storePassword } = this.requireCredentials();
    const form = new URLSearchParams({
      store_id: storeId,
      store_passwd: storePassword,
      total_amount: poishaToTakaString(input.amountPoisha),
      currency: input.currency,
      tran_id: input.tranId,
      success_url: input.successUrl,
      fail_url: input.failUrl,
      cancel_url: input.cancelUrl,
      ipn_url: input.ipnUrl,
      emi_option: "0",
      cus_name: input.customer.name.slice(0, 50),
      cus_email: input.customer.email.slice(0, 50),
      cus_add1: input.customer.address1.slice(0, 50),
      cus_city: input.customer.city.slice(0, 50),
      cus_postcode: (input.customer.postcode?.trim() || "1000").slice(0, 30),
      cus_country: (input.customer.country ?? "Bangladesh").slice(0, 50),
      cus_phone: input.customer.phone.slice(0, 20),
      shipping_method: "Courier",
      num_of_item: String(Math.max(1, Math.min(9, input.itemCount))),
      weight_of_items: "1.00",
      ship_name: input.shipping.name.slice(0, 50),
      ship_add1: input.shipping.address1.slice(0, 50),
      ship_city: input.shipping.city.slice(0, 50),
      // The gateway rejects an empty ship_postcode ("field is required");
      // orders without a postal code fall back to Dhaka 1000.
      ship_postcode: (input.shipping.postcode?.trim() || "1000").slice(0, 50),
      ship_country: (input.shipping.country ?? "Bangladesh").slice(0, 50),
      product_name: input.productNames.join(",").slice(0, 255) || "FreshFly groceries",
      product_category: "groceries",
      product_profile: "general",
      ...(input.valueA ? { value_a: input.valueA.slice(0, 255) } : {}),
      ...(input.valueB ? { value_b: input.valueB.slice(0, 255) } : {}),
    });
    let res: Response;
    try {
      res = await this.request("https://sandbox.sslcommerz.com/gwprocess/v4/api.php", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: form.toString(),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      logger.error("sslcommerz initiate request failed");
      throw ApiError.internal("Payment gateway is unreachable");
    }
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    const url = typeof json?.GatewayPageURL === "string" ? json.GatewayPageURL : null;
    if (!res.ok || json?.status !== "SUCCESS" || !url) {
      // Safe audit only: gateway status/reason words, never credentials or full payload.
      logger.error("sslcommerz initiate rejected", {
        gatewayStatus: String(json?.status ?? res.status),
        ...(typeof json?.failedreason === "string" ? { gatewayReason: json.failedreason.slice(0, 200) } : {}),
      });
      throw ApiError.internal("Payment gateway rejected the session");
    }
    let gatewayPage: URL;
    try {
      gatewayPage = new URL(url);
    } catch {
      throw ApiError.internal("Payment gateway returned an invalid checkout URL");
    }
    const expectedHost = "sandbox.sslcommerz.com";
    if (
      gatewayPage.protocol !== "https:" ||
      gatewayPage.hostname !== expectedHost ||
      gatewayPage.port ||
      gatewayPage.username ||
      gatewayPage.password
    ) {
      logger.error("sslcommerz returned an unexpected hosted-checkout origin");
      throw ApiError.internal("Payment gateway returned an invalid checkout URL");
    }
    return {
      gatewayPageUrl: gatewayPage.toString(),
      sessionKey: typeof json.sessionkey === "string" ? json.sessionkey : null,
    };
  }

  async validateTransaction(valId: string): Promise<ValidationResult> {
    const { storeId, storePassword } = this.requireCredentials();
    const qs = new URLSearchParams({
      val_id: valId,
      store_id: storeId,
      store_passwd: storePassword,
      format: "json",
    });
    let res: Response;
    try {
      res = await this.request(`https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php?${qs.toString()}`, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      logger.error("sslcommerz validation request failed");
      throw ApiError.internal("Payment gateway unreachable during validation");
    }
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok || !json) {
      logger.error("sslcommerz validation rejected", { httpStatus: res.status });
      throw ApiError.internal("Payment validation failed");
    }
    const str = (k: string) => (typeof json[k] === "string" ? (json[k] as string) : null);
    return {
      status: str("status") ?? "",
      tranId: str("tran_id"),
      valId: str("val_id"),
      amount: str("amount"),
      currency: str("currency") ?? str("currency_type"),
      bankTranId: str("bank_tran_id"),
      cardBrand: str("card_brand"),
      riskLevel: str("risk_level"),
      raw: json,
    };
  }
}

let cached: SslCommerzClient | null = null;

/** Process-wide gateway client bound to server env (never per-request secrets). */
export function getSslCommerzClient(): SslCommerzClient {
  cached ??= new HttpSslCommerzClient();
  return cached;
}
