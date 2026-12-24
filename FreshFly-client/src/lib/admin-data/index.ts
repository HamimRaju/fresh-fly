/**
 * Admin mock-data entry point — Phase-1 slices (overview, people, stores,
 * catalogue, orders, transactions, support, settings) plus shared identity.
 * TODO(phase-2): replace each slice with GET /api/admin/* calls; enforce
 * admin rights server-side.
 */
export * from "./shared";
export * from "./overview";
export * from "./people";
export * from "./stores";
export * from "./catalogue";
export * from "./orders";
export * from "./transactions";
export * from "./support";
export * from "./settings";
