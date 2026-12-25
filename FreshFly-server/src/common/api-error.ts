/** Central application error type. Codes are the stable API error vocabulary. */
export const ERROR_CODES = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  PAYLOAD_TOO_LARGE: 413,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export class ApiError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = ERROR_CODES[code];
    this.details = details;
  }

  static validation(message = "Validation failed", details?: unknown): ApiError {
    return new ApiError("VALIDATION_ERROR", message, details);
  }
  static unauthenticated(message = "Authentication required"): ApiError {
    return new ApiError("UNAUTHENTICATED", message);
  }
  static forbidden(message = "Forbidden"): ApiError {
    return new ApiError("FORBIDDEN", message);
  }
  static notFound(message = "Resource not found"): ApiError {
    return new ApiError("NOT_FOUND", message);
  }
  static conflict(message = "Conflict", details?: unknown): ApiError {
    return new ApiError("CONFLICT", message, details);
  }
  static rateLimited(message = "Too many requests"): ApiError {
    return new ApiError("RATE_LIMITED", message);
  }
  static payloadTooLarge(message = "Request payload is too large"): ApiError {
    return new ApiError("PAYLOAD_TOO_LARGE", message);
  }
  static unavailable(message = "Service temporarily unavailable"): ApiError {
    return new ApiError("SERVICE_UNAVAILABLE", message);
  }
  static internal(message = "Internal server error"): ApiError {
    return new ApiError("INTERNAL", message);
  }
}
