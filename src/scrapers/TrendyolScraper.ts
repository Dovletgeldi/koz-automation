// src/scrapers/TrendyolScraper.ts
// ─────────────────────────────────────────────────────────────────
// Concrete scraper strategy for Trendyol buyer accounts.
// Implements login() and scrapeOrders() from BaseScraper.
// ─────────────────────────────────────────────────────────────────

import type { BrowserContext, Page } from "playwright";
import { BaseScraper } from "./BaseScraper";
import { convertTurkishDate, getCutoffDate, parseSheetDate } from "../dateUtils";
import { config } from "../config";
import type { Order } from "../types";

const MAX_ORDERS = 20;

interface RawProductInfo {
  photoUrl: string;
  brand: string;
  name: string;
  price: string;
  quantity: string;
}

export class TrendyolScraper extends BaseScraper {
  readonly siteName = "Trendyol";
  readonly siteKey = "trendyol";
  readonly ordersUrl = "https://www.trendyol.com/hesabim/siparislerim";
  readonly loggedInSelector = '[data-testid="order-list-item"], .account-nav-item';

  // ── Login ────────────────────────────────────────────────────────

  protected async login(page: Page, context: BrowserContext): Promise<void> {
    console.log(`🔐 [${this.siteName}] Logging in...`);
    await page.goto("https://www.trendyol.com/giris", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);

    // Dismiss cookie banner if present
    try {
      await page.waitForSelector("#onetrust-accept-btn-handler", { timeout: 5000 });
      await page.click("#onetrust-accept-btn-handler");
      await page.waitForTimeout(1000);
      console.log(`🍪 [${this.siteName}] Cookie banner dismissed`);
    } catch {
      console.log(`ℹ️  [${this.siteName}] No cookie banner`);
    }

    // Step 1: Email
    await page.waitForSelector("#login-email", { timeout: 15000 });
    await page.type("#login-email", config.trendyol.email, { delay: 80 });
    await page.click(".email-check-button");

    // Step 2: Password (revealed after email step)
    await page.waitForSelector("#login-password", { timeout: 10000 });
    await page.type("#login-password", config.trendyol.password, { delay: 80 });
    await page.click(".login-button");

    await page.waitForNavigation({ waitUntil: "networkidle", timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(3000);
  }

  // ── Scrape ───────────────────────────────────────────────────────

  protected async scrapeOrders(page: Page, daysBack: number): Promise<Order[]> {
    // Scroll to load all visible orders
    console.log(`📜 [${this.siteName}] Scrolling to load orders...`);
    let previousCount = -1;
    let loadedOrders = await page.$$('[data-testid="order-list-item"]');

    while (loadedOrders.length < MAX_ORDERS && loadedOrders.length !== previousCount) {
      previousCount = loadedOrders.length;
      await page.evaluate(() => window.scrollBy(0, 10000));
      await page.waitForTimeout(2000);
      loadedOrders = await page.$$('[data-testid="order-list-item"]');
    }

    console.log(`📦 [${this.siteName}] Found ${loadedOrders.length} orders, checking last ${daysBack} days...`);

    const cutoff = getCutoffDate(daysBack);
    const allOrders: Order[] = [];
    let processedCount = 0;

    for (let i = 0; i < Math.min(loadedOrders.length, MAX_ORDERS); i++) {
      // Re-query after navigating back to orders list
      const currentOrders = await page.$$('[data-testid="order-list-item"]');
      const orderDiv = currentOrders[processedCount];
      if (!orderDiv) break;

      processedCount++;

      const button = await orderDiv.$('[data-testid="order-detail-button"]');
      if (!button) continue;

      await button.click();
      await page.waitForNavigation({ waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(3000);

      // Extract order date
      const rawDate = await page.evaluate((): string => {
        const ddElements = document.querySelectorAll(".order-info-item dd");
        return ddElements[1]?.textContent?.trim() ?? "";
      });

      const orderDate = convertTurkishDate(rawDate);

      // Stop once we hit orders older than the cutoff
      if (orderDate && parseSheetDate(orderDate) < cutoff) {
        console.log(`⏹️  [${this.siteName}] Order ${orderDate} older than ${daysBack} days, stopping`);
        await page.goBack();
        break;
      }

      // Extract per-shipment product details
      const shipmentCards = await page.$$(".shipment-card");

      for (const shipmentCard of shipmentCards) {
        const shipmentNumber = await shipmentCard.evaluate((el: Element): string => {
          return el.querySelector(".shipment-number-info .text")?.textContent?.trim() ?? "N/A";
        });

        const products = await shipmentCard.$$(".product");

        for (const product of products) {
          const info = await product.evaluate((el: Element): RawProductInfo => {
            const sizeCountDivs = el.querySelectorAll(".size-count-info div");

            let quantity = "1";
            if (sizeCountDivs.length > 1) {
              const spans = sizeCountDivs[1]?.querySelectorAll("span") ?? [];
              if (spans.length > 1) quantity = spans[1]?.textContent?.trim() ?? "1";
            }

            let name = el.querySelector(".product-name")?.textContent?.trim() ?? "N/A";
            if (name !== "N/A") name = name.split(" ").slice(0, 5).join(" ");

            let price = el.querySelector(".selling-price")?.textContent?.trim() ?? "N/A";
            if (price !== "N/A") price = price.replace(",", ".").replace(" TL", "").trim();

            return {
              photoUrl: (el.querySelector("img") as HTMLImageElement | null)?.src ?? "N/A",
              brand: el.querySelector(".brand-name")?.textContent?.trim() ?? "N/A",
              name,
              price,
              quantity,
            };
          });

          console.log(`  ✅ ${orderDate} | ${shipmentNumber} | ${info.name} | ${info.price} TL`);

          allOrders.push({
            date: orderDate,
            site: this.siteName,
            orderNo: shipmentNumber,
            productName: `${info.brand} ${info.name}`.trim(),
            quantity: info.quantity,
            price: info.price,
            photoUrl: info.photoUrl,
          });
        }
      }

      await page.goBack();
      await page.waitForTimeout(3000);
    }

    return allOrders;
  }
}
