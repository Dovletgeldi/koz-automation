// src/scrapers/HepsiburadaScraper.ts
// ─────────────────────────────────────────────────────────────────
// Concrete scraper strategy for Hepsiburada buyer accounts.
// STATUS: Template — selectors need tuning once enabled.
//
// To enable:
//   1. Set enabled: true in ScraperRegistry.ts
//   2. Add HEPSIBURADA_EMAIL / HEPSIBURADA_PASSWORD to .env
//   3. Open https://www.hepsiburada.com/hesabim/siparislerim in Chrome
//      → right-click an order → Inspect → update selectors below
// ─────────────────────────────────────────────────────────────────

import type { BrowserContext, Page } from "playwright";
import { BaseScraper } from "./BaseScraper";
import { config } from "../config";
import type { Order } from "../types";

interface RawHepsiProduct {
  orderNo: string;
  dateText: string;
  productName: string;
  price: string;
  photoUrl: string;
}

export class HepsiburadaScraper extends BaseScraper {
  readonly siteName = "Hepsiburada";
  readonly siteKey = "hepsiburada";
  readonly ordersUrl = "https://www.hepsiburada.com/hesabim/siparislerim";
  readonly loggedInSelector = "[class*='orderList'], [class*='order-list']";

  // ── Login ────────────────────────────────────────────────────────

  protected async login(page: Page, context: BrowserContext): Promise<void> {
    console.log(`🔐 [${this.siteName}] Logging in...`);
    await page.goto("https://www.hepsiburada.com/giris-yap", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);

    await page.fill('input[type="email"], input[name="email"]', config.hepsiburada.email);
    await page.fill('input[type="password"]', config.hepsiburada.password);
    await page.click('button[type="submit"]');

    await page.waitForNavigation({ waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2000);
  }

  // ── Scrape ───────────────────────────────────────────────────────

  protected async scrapeOrders(page: Page, _daysBack: number): Promise<Order[]> {
    // TODO: Update selectors after inspecting the real orders page
    const rawProducts = await page.evaluate((): RawHepsiProduct[] => {
      const results: RawHepsiProduct[] = [];
      const cards = document.querySelectorAll("[class*='OrderListItem'], [class*='order-item']");

      cards.forEach((card) => {
        const orderNo = card.querySelector("[class*='orderNumber']")?.textContent?.trim() ?? "";
        const dateText = card.querySelector("[class*='orderDate']")?.textContent?.trim() ?? "";
        const productName = card.querySelector("[class*='productName']")?.textContent?.trim() ?? "";
        const price = card.querySelector("[class*='price']")?.textContent?.trim() ?? "";
        const photoUrl =
          (card.querySelector("img") as HTMLImageElement | null)?.src ?? "";

        if (productName) results.push({ orderNo, dateText, productName, price, photoUrl });
      });

      return results;
    });

    return rawProducts.map((r) => ({
      date: r.dateText,
      site: this.siteName,
      orderNo: r.orderNo,
      productName: r.productName,
      quantity: "1",
      price: r.price,
      photoUrl: r.photoUrl,
    }));
  }
}
