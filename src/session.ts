// src/session.ts
// ─────────────────────────────────────────────────────────────────
// Persists Playwright browser cookies to disk per site.
// On the next run, cookies are restored so login is skipped.
// ─────────────────────────────────────────────────────────────────

import fs from "fs";
import path from "path";
import type { BrowserContext, Cookie } from "playwright";

const SESSION_DIR = path.join(__dirname, "..", "sessions");

if (!fs.existsSync(SESSION_DIR)) {
  fs.mkdirSync(SESSION_DIR, { recursive: true });
}

function sessionPath(siteName: string): string {
  return path.join(SESSION_DIR, `${siteName}.json`);
}

export async function saveSession(siteName: string, context: BrowserContext): Promise<void> {
  const cookies = await context.cookies();
  fs.writeFileSync(sessionPath(siteName), JSON.stringify(cookies, null, 2));
  console.log(`💾 Session saved for ${siteName}`);
}

export async function loadSession(siteName: string, context: BrowserContext): Promise<boolean> {
  const p = sessionPath(siteName);
  if (!fs.existsSync(p)) return false;

  try {
    const cookies = JSON.parse(fs.readFileSync(p, "utf-8")) as Cookie[];
    await context.addCookies(cookies);
    console.log(`🔑 Session loaded for ${siteName}`);
    return true;
  } catch {
    return false;
  }
}

export function clearSession(siteName: string): void {
  const p = sessionPath(siteName);
  if (fs.existsSync(p)) {
    fs.unlinkSync(p);
    console.log(`🗑️  Session cleared for ${siteName}`);
  }
}
