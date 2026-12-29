import type { Server } from "node:http";
import app from "./app.js";
import { closeDatabase, connectMongoose } from "./config/db.js";
import { env } from "./config/env.js";
import {
  GOOGLE_OAUTH_REDIRECT_URI,
  isGoogleOAuthConfigured,
} from "./integrations/better-auth/auth.js";
import { logger } from "./utils/logger.js";

const server: Server = app.listen(env.PORT, () => {
  logger.info(`Fresh Fly server listening on port ${env.PORT} (${env.NODE_ENV})`);
  if (isGoogleOAuthConfigured) {
    // Not a secret (it is sent to Google in plain sight) and the exact value
    // that must be registered in Google Cloud console — logging it prevents
    // guessing the URI, which otherwise surfaces only as Google's
    // `400 redirect_uri_mismatch`.
    logger.info(
      `Google OAuth enabled; register this redirect URI in Google Cloud console: ${GOOGLE_OAUTH_REDIRECT_URI}`,
    );
  }
});

// Warm the Mongoose connection in the background. Failure is logged, not
// fatal: the driver client (Better Auth) connects lazily, and /health
// stays truthful either way. Domain modules connect on demand later.
void connectMongoose().catch((err: unknown) => {
  logger.warn("initial mongoose connection failed; will retry on demand", {
    name: err instanceof Error ? err.name : "unknown",
  });
});

async function shutdown(signal: string): Promise<void> {
  logger.info(`${signal} received; shutting down`);
  server.close(() => {
    // Vercel may reuse a warm module/runtime after an invocation lifecycle
    // signal. Better Auth holds the MongoClient for the lifetime of this
    // module, so closing it here would leave subsequent auth requests with a
    // permanently closed topology. Let the serverless runtime reclaim its
    // resources; standalone Node servers still close both DB connections.
    if (process.env.VERCEL === "1") {
      process.exit(0);
      return;
    }
    void closeDatabase().finally(() => process.exit(0));
  });
  // Do not hang forever on keep-alive sockets.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
