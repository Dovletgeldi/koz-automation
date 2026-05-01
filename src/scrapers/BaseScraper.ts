// src/scrapers/BaseScraper.ts
// ─────────────────────────────────────────────────────────────────
// Abstract base class that defines the Strategy interface.
//
// Every concrete scraper (Trendyol, Amazon, etc.) must extend this
// class and implement:
//   - login()       → handles site-specific authentication
//   - scrapeOrders() → extracts orders from the authenticated session
//
// The public entry point is fetchOrders(), which is defined here
// and orchestrates session management, login, and scraping.
// Concrete strategies never override fetchOrders() directly.
// ─────────────────────────────────────────────────────────────────

import type { Browser, BrowserContext, Page } from "playwright";
import { saveSession, loadSession, clearSession } from "../session";
import type { Order } from "../types";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

export abstract class BaseScraper {
  /** Display name used in logs e.g. "Trendyol" */
  abstract readonly siteName: string;

  /** Internal key used for session file naming e.g. "trendyol" */
  abstract readonly siteKey: string;

  /** URL to navigate to in order to verify the session is still valid */
  abstract readonly ordersUrl: string;

  /**
   * CSS selector that only exists when the user is logged in.
   * Used to detect whether a restored session is still valid.
   */
  abstract readonly loggedInSelector: string;

  // ── Abstract methods every strategy must implement ───────────────

  /**
   * Performs site-specific login using page and context.
   * Called automatically when no valid session exists.
   */
  protected abstract login(page: Page, context: BrowserContext): Promise<void>;

  /**
   * Scrapes order data from the authenticated orders page.
   * The page is already navigated to ordersUrl and logged in
   * before this method is called.
   */
  protected abstract scrapeOrders(page: Page, daysBack: number): Promise<Order[]>;

  // ── Public entry point (defined once, used by all strategies) ────

  /**
   * Orchestrates session loading → login if needed → scraping.
   * This is what ScraperRegistry calls for each strategy.
   */
  async fetchOrders(browser: Browser, daysBack: number): Promise<Order[]> {
    console.log(`\n🛒 [${this.siteName}] Starting order fetch...`);

    const context = await browser.newContext({ userAgent: USER_AGENT });
    const page = await context.newPage();

    try {
      await this.ensureAuthenticated(page, context);
      await page.goto(this.ordersUrl, { waitUntil: "networkidle" });
      await page.waitForTimeout(3000);

      const orders = await this.scrapeOrders(page, daysBack);
      console.log(`✅ [${this.siteName}] Fetched ${orders.length} order line items`);
      return orders;
    } finally {
      await context.close();
    }
  }

  // ── Private helpers ──────────────────────────────────────────────

  private async ensureAuthenticated(page: Page, context: BrowserContext): Promise<void> {
    const sessionLoaded = await loadSession(this.siteKey, context);

    if (sessionLoaded) {
      await page.goto(this.ordersUrl, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(2000);

      const isLoggedIn = await page.$(this.loggedInSelector);
      if (isLoggedIn) {
        console.log(`✅ [${this.siteName}] Session still valid`);
        return;
      }

      console.log(`🔄 [${this.siteName}] Session expired, logging in again...`);
      clearSession(this.siteKey);
    }

    await this.login(page, context);
    await saveSession(this.siteKey, context);
    console.log(`✅ [${this.siteName}] Login successful`);
  }
}
