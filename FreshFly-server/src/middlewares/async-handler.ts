import type { NextFunction, Request, Response } from "express";

/**
 * Async handling strategy: Express 5 forwards rejected promises from
 * handlers to the error middleware automatically. `asyncHandler` remains
 * available for handlers that prefer explicit wrapping (and is used in
 * tests to pin the contract).
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}
