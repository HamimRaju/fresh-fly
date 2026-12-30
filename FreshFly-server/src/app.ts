import cors from "cors";
import express from "express";
import { toNodeHandler } from "better-auth/node";
import { env, isProduction } from "./config/env.js";
import { getDatabaseStatus } from "./config/db.js";
import { auth } from "./integrations/better-auth/auth.js";
import { sendSuccess } from "./common/envelope.js";
import { requestContext } from "./middlewares/request-context.js";
import { securityHeaders } from "./middlewares/security-headers.js";
import { authRateLimiter, generalRateLimiter } from "./middlewares/rate-limit.js";
import { errorHandler, notFoundHandler } from "./middlewares/error-handler.js";
import { apiV1Router } from "./modules/router.js";

const app = express();
app.disable("x-powered-by");

app.use(requestContext);
app.use(securityHeaders);

app.use(
  cors({
    // Explicit allowlisted origins only — NEVER "*" with credentials.
    // Outside production the local Next.js origin is also allowed so a
    // localhost client works against a production-shaped CLIENT_URL.
    origin: isProduction
      ? env.CLIENT_URL
      : [env.CLIENT_URL, "http://localhost:3000"],
    credentials: true,
  }),
);

// Better Auth handler MUST be mounted before express.json()
// (body parser would consume the request stream). Express 5 catch-all syntax.
app.use("/api/auth", authRateLimiter);
app.all("/api/auth/{*any}", toNodeHandler(auth));

app.use("/api", generalRateLimiter);
app.use(express.json({ limit: "1mb" }));
// SSLCommerz return/IPN callbacks are form-urlencoded (Phase 4).
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

const startedAt = Date.now();

/** Public service landing response; does not probe the database. */
app.get("/", (_req, res) => {
  sendSuccess(res, {
    service: "Fresh Fly API",
    status: "ok",
    apiVersion: "v1",
    health: "/health",
  });
});

/** Application liveness only — never touches the database, never leaks infra detail. */
app.get("/health", (_req, res) => {
  sendSuccess(res, {
    status: "ok",
    environment: env.NODE_ENV,
    // Boolean only (never values): lets operators confirm the payment
    // gateway is provisioned without exposing credentials.
    sslcommerzConfigured:
      env.SSLCOMMERZ_SANDBOX === "true" &&
      Boolean(env.SSLCOMMERZ_STORE_ID && env.SSLCOMMERZ_STORE_PASSWORD),
    uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
    timestamp: new Date().toISOString(),
  });
});

/** Database availability, reported separately from application health. */
app.get("/health/database", async (_req, res, next) => {
  try {
    const db = await getDatabaseStatus(isProduction ? 5_000 : 2_000);
    const ok = db.driverPingOk;
    res.status(ok ? 200 : 503).json({
      success: ok,
      data: {
        status: ok ? "ok" : "unavailable",
        driverPingOk: db.driverPingOk,
        mongooseReadyState: db.mongooseReadyState,
      },
    });
  } catch (err) {
    next(err);
  }
});

app.use("/api/v1", apiV1Router);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
