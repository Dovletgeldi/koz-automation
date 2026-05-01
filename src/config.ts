// src/config.ts
// ─────────────────────────────────────────────────────────────────
// Loads .env once, validates required fields, exports typed Config.
// Every other module imports from here — never from process.env directly.
// ─────────────────────────────────────────────────────────────────

import "dotenv/config";
import type { Config } from "./types";

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

function optionalEnv(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export const config: Config = {
  trendyol: {
    email: requireEnv("TRENDYOL_EMAIL"),
    password: requireEnv("TRENDYOL_PASSWORD"),
  },
  amazon: {
    email: optionalEnv("AMAZON_EMAIL", ""),
    password: optionalEnv("AMAZON_PASSWORD", ""),
  },
  hepsiburada: {
    email: optionalEnv("HEPSIBURADA_EMAIL", ""),
    password: optionalEnv("HEPSIBURADA_PASSWORD", ""),
  },
  kitapyurdu: {
    email: optionalEnv("KITAPYURDU_EMAIL", ""),
    password: optionalEnv("KITAPYURDU_PASSWORD", ""),
  },
  nadirkitap: {
    email: optionalEnv("NADIRKITAP_EMAIL", ""),
    password: optionalEnv("NADIRKITAP_PASSWORD", ""),
  },
  google: {
    sheetId: requireEnv("GOOGLE_SHEET_ID"),
    sheetTab: optionalEnv("GOOGLE_SHEET_TAB", "Genel"),
    credentialsPath: optionalEnv("GOOGLE_CREDENTIALS_PATH", "./google-credentials.json"),
  },
  scheduler: {
    cronSchedule: optionalEnv("CRON_SCHEDULE", "0 8 * * *"),
    fetchDaysBack: parseInt(optionalEnv("FETCH_DAYS_BACK", "3")),
  },
  headless: optionalEnv("HEADLESS", "true") !== "false",
};
