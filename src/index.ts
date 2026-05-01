// src/index.ts
// ─────────────────────────────────────────────────────────────────
// Main entry point. Uses ScraperRegistry to run all enabled
// strategies and writes results to Google Sheets.
//
// Dev:        npx ts-node src/index.ts
// Production: npm run build && npm run run-now
// ─────────────────────────────────────────────────────────────────

import { chromium } from "playwright";
import { config } from "./config";
import { ScraperRegistry } from "./scrapers/ScraperRegistry";
import { writeOrders } from "./sheets";

async function run(): Promise<void> {
  console.log("═══════════════════════════════════════════════");
  console.log(`🚀 KöZ Order Tracker — ${new Date().toLocaleString("tr-TR")}`);
  console.log(`📅 Fetching orders from last ${config.scheduler.fetchDaysBack} days`);
  console.log("═══════════════════════════════════════════════");

  const browser = await chromium.launch({ headless: config.headless });

  try {
    const registry = new ScraperRegistry();
    const allOrders = await registry.runAll(browser, config.scheduler.fetchDaysBack);

    console.log(`\n📦 Total orders fetched: ${allOrders.length}`);
    await writeOrders(allOrders);
  } finally {
    await browser.close();
  }

  console.log("\n✅ Done!\n");
}

run().catch((err: unknown) => {
  console.error("💥 Fatal error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
