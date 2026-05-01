// src/types.ts
// ─────────────────────────────────────────────────────────────────
// Shared domain types used across the entire project.
// ─────────────────────────────────────────────────────────────────

/**
 * A single ordered product line item.
 * One platform order may contain multiple products —
 * each becomes its own row in Google Sheets.
 */
export interface Order {
  /** Formatted as "DD.MM.YYYY" */
  date: string;
  /** Platform name e.g. "Trendyol" — used for logging only, not written to sheet */
  site: string;
  /** Shipment or order number from the platform — used as duplicate check key */
  orderNo: string;
  /** Brand + product name (trimmed to first 5 words) — written to column H */
  productName: string;
  /** Quantity as string e.g. "2" */
  quantity: string;
  /** Price in TL as string e.g. "439.90" */
  price: string;
  /** Direct URL to the product image */
  photoUrl: string;
}

/**
 * Resolved, type-safe environment config.
 * Loaded once at startup via config.ts.
 */
export interface Config {
  trendyol: SiteCredentials;
  amazon: SiteCredentials;
  hepsiburada: SiteCredentials;
  kitapyurdu: SiteCredentials;
  nadirkitap: SiteCredentials;
  google: GoogleConfig;
  scheduler: SchedulerConfig;
  headless: boolean;
}

export interface SiteCredentials {
  email: string;
  password: string;
}

export interface GoogleConfig {
  sheetId: string;
  sheetTab: string;
  credentialsPath: string;
}

export interface SchedulerConfig {
  cronSchedule: string;
  fetchDaysBack: number;
}
