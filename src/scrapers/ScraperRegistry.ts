// src/scrapers/ScraperRegistry.ts
// ─────────────────────────────────────────────────────────────────
// Maintains the list of all scraper strategies and runs the enabled
// ones. To add a new site:
//   1. Create src/scrapers/YourSiteScraper.ts extending BaseScraper
//   2. Import it here and add an entry to SCRAPERS with enabled: true
// ─────────────────────────────────────────────────────────────────

import type { Browser } from "playwright";
import type { BaseScraper } from "./BaseScraper";
import type { Order } from "../types";
import { TrendyolScraper } from "./TrendyolScraper";
import { AmazonScraper } from "./AmazonScraper";
import { HepsiburadaScraper } from "./HepsiburadaScraper";

interface ScraperEntry {
  scraper: BaseScraper;
  enabled: boolean;
}

const SCRAPERS: ScraperEntry[] = [
  { scraper: new TrendyolScraper(),    enabled: true  },
  { scraper: new AmazonScraper(),      enabled: true  },
  { scraper: new HepsiburadaScraper(), enabled: false },
  // { scraper: new KitapyurduScraper(),  enabled: false },
  // { scraper: new NadirkitapScraper(),  enabled: false },
];

export class ScraperRegistry {
  /**
   * Runs all enabled scrapers sequentially and returns every order found.
   * Errors in one scraper are logged but do not stop the others.
   */
  async runAll(browser: Browser, daysBack: number): Promise<Order[]> {
    const allOrders: Order[] = [];

    for (const { scraper, enabled } of SCRAPERS) {
      if (!enabled) {
        console.log(`⏭️  [${scraper.siteName}] Skipped (disabled)`);
        continue;
      }

      try {
        const orders = await scraper.fetchOrders(browser, daysBack);
        allOrders.push(...orders);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`❌ [${scraper.siteName}] Error: ${message}`);
      }
    }

    return allOrders;
  }
}
