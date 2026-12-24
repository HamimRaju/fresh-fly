"use client";

import { useEffect } from "react";

/**
 * Root App Router error boundary (replaces the entire document when root layout throws).
 * Uses inline FreshFly design tokens because global CSS may not be mounted.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("FreshFly global error:", error.digest ?? error.message);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          backgroundColor: "#F8F7EF",
          color: "#182B23",
          fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <main
          style={{
            maxWidth: "32rem",
            width: "100%",
            backgroundColor: "#FFFFFF",
            border: "1px solid #DBE5DC",
            borderRadius: "14px",
            padding: "40px 32px",
            textAlign: "center",
          }}
        >
          <span
            style={{
              display: "inline-block",
              backgroundColor: "rgba(186, 26, 26, 0.1)",
              color: "#BA1A1A",
              fontSize: "12px",
              fontWeight: 700,
              padding: "4px 10px",
              borderRadius: "6px",
            }}
          >
            Application Error
          </span>
          <h1
            style={{
              margin: "16px 0 8px",
              color: "#173F35",
              fontSize: "24px",
              fontWeight: 700,
            }}
          >
            Unable to display this page
          </h1>
          <p style={{ margin: "0 0 24px", color: "#67756D", fontSize: "15px", lineHeight: 1.5 }}>
            A rendering error interrupted the FreshFly view. Reloading usually clears this right
            away. Your cart and account remain safe.
          </p>
          <div style={{ display: "flex", gap: "12px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={reset}
              style={{
                height: "40px",
                padding: "0 20px",
                borderRadius: "6px",
                border: "none",
                backgroundColor: "#173F35",
                color: "#FFFFFF",
                fontWeight: 600,
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              Reload Page
            </button>
            <a
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                height: "40px",
                padding: "0 20px",
                borderRadius: "6px",
                border: "1px solid #DBE5DC",
                backgroundColor: "#F8F7EF",
                color: "#173F35",
                fontWeight: 600,
                fontSize: "14px",
                textDecoration: "none",
              }}
            >
              Back to Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
