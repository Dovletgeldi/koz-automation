// src/scrapers/AmazonScraper.ts
// ─────────────────────────────────────────────────────────────────
// Concrete scraper strategy for Amazon.com.tr buyer accounts.
// ─────────────────────────────────────────────────────────────────

import type { BrowserContext, Page } from "playwright";
import { BaseScraper } from "./BaseScraper";
import { config } from "../config";
import type { Order } from "../types";

interface RawAmazonProduct {
  orderNo: string;
  dateText: string;
  productName: string;
  price: string;
  photoUrl: string;
}

export class AmazonScraper extends BaseScraper {
  readonly siteName = "Amazon TR";
  readonly siteKey = "amazon";
  readonly ordersUrl = "https://www.amazon.com.tr/gp/css/order-history";
  readonly loggedInSelector = "#ordersContainer, .order-card";

  // ── Login ────────────────────────────────────────────────────────

  protected async login(page: Page, context: BrowserContext): Promise<void> {
    console.log(`🔐 [${this.siteName}] Logging in...`);

    const loginUrl =
      "https://www.amazon.com.tr/ap/signin" +
      "?openid.pape.max_auth_age=0" +
      "&openid.return_to=https%3A%2F%2Fwww.amazon.com.tr%2F" +
      "&openid.identity=http%3A%2F%2Fspecs.openid.net%2Fauth%2F2.0%2Fidentifier_select" +
      "&openid.assoc_handle=trflex" +
      "&openid.mode=checkid_setup" +
      "&openid.claimed_id=http%3A%2F%2Fspecs.openid.net%2Fauth%2F2.0%2Fidentifier_select" +
      "&openid.ns=http%3A%2F%2Fspecs.openid.net%2Fauth%2F2.0";

    await page.goto(loginUrl, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(1500);

    // Step 1: Email
    await page.fill("#ap_email", config.amazon.email);
    await page.click("#continue");
    await page.waitForTimeout(1500);

    // Step 2: Password
    await page.fill("#ap_password", config.amazon.password);
    await page.click("#signInSubmit");

    await page.waitForNavigation({ waitUntil: "networkidle", timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2000);
  }

  // ── Scrape ───────────────────────────────────────────────────────

  protected async scrapeOrders(page: Page, _daysBack: number): Promise<Order[]> {
    await page.waitForTimeout(2000);

    const rawProducts = await page.evaluate((): RawAmazonProduct[] => {
      const results: RawAmazonProduct[] = [];
      const orderCards = document.querySelectorAll(".order-card, [class*='order-card']");

      orderCards.forEach((card) => {
        const orderNo =
          card.querySelector(".yohtmlc-order-id span:last-child, [class*='order-id'] span")
            ?.textContent?.trim() ?? "";

        const dateText =
          card.querySelector(".a-color-secondary.value, [class*='order-date']")
            ?.textContent?.trim() ?? "";

        const productEls = card.querySelectorAll(
          ".yohtmlc-item, .shipment-top-row, [class*='item-box']"
        );

        productEls.forEach((product) => {
          const productName =
            product.querySelector(".a-link-normal[href*='/dp/'], .yohtmlc-product-title")
              ?.textContent?.trim() ?? "";

          const photoUrl =
            (product.querySelector("img.yo-critical-feature, img[data-a-image-name]") as HTMLImageElement | null)
              ?.src ?? "";

          const price =
            product.querySelector(".a-color-price, .a-price")?.textContent?.trim() ?? "";

          if (productName) {
            results.push({ orderNo, dateText, productName, price, photoUrl });
          }
        });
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
