// src/sheets.ts
// ─────────────────────────────────────────────────────────────────
// Google Sheets integration.
//
// Sheet column layout:
//   A  Notes        — personal notes, never touched by script
//   B  Batch no     — Istanbul worker fills when order is received
//   C  No           — auto-generated order ID (e.g. N77, M12)
//   D  Tarih        — order date (DD.MM.YYYY)
//   E  Teslimat     — shipment number from platform (duplicate check)
//   F  Adet         — quantity
//   G  Fiyat        — price in TL
//   H  Product name — brand + product name
//   I  Resmi        — product photo URL
//   J  USD          — formula (TL ÷ USD rate)
//   K  KG           — weight, Ashgabat worker fills
//   L  TL           — formula
//   M  KG tmt       — formula
//   N  TMT          — formula (includes profit margin)
//   O  Toplam       — formula (sum)
//   P  Alıcı        — buyer name, matched manually from IMO/Instagram
//   Q  Tel          — buyer phone, matched manually
//   R  Alyndı       — received status, Ashgabat worker fills
//   S  Payment type — manual dropdown
// ─────────────────────────────────────────────────────────────────

import { google } from "googleapis";
import { config } from "./config";
import type { Order } from "./types";

// Month prefix map: month number → abbreviation used in order IDs
const MONTH_PREFIXES: Readonly<Record<number, string>> = {
  1: "O", 2: "Ş", 3: "M",  4: "N",  5: "My", 6: "H",
  7: "T", 8: "Ag", 9: "Ey", 10: "Ek", 11: "Ks", 12: "Ar",
};

function getAuthClient() {
  return new google.auth.GoogleAuth({
    keyFile: config.google.credentialsPath,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
}

/**
 * Returns a Set of all shipment numbers already in column E.
 * Used to skip orders already written to the sheet.
 */
async function getExistingShipmentNumbers(): Promise<Set<string>> {
  const auth = await getAuthClient();
  const sheets = google.sheets({ version: "v4", auth });

  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: config.google.sheetId,
      range: `${config.google.sheetTab}!E:E`,
    });

    const existing = new Set(
      (res.data.values ?? []).flat().filter(Boolean) as string[]
    );
    console.log(`📋 Found ${existing.size} existing shipment numbers in sheet`);
    return existing;
  } catch (err) {
    console.error("❌ Could not read sheet:", err instanceof Error ? err.message : err);
    return new Set();
  }
}

/**
 * Reads column C to determine the next auto-generated order ID.
 * IDs are prefixed by the current month abbreviation e.g. "N77".
 * If the month has changed, numbering resets from 1.
 */
async function getNextOrderId(): Promise<string> {
  const auth = await getAuthClient();
  const sheets = google.sheets({ version: "v4", auth });

  const now = new Date();
  const prefix = MONTH_PREFIXES[now.getMonth() + 1] ?? "?";

  try {
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: config.google.sheetId,
      range: `${config.google.sheetTab}!C2:C`,
    });

    const ids = (res.data.values ?? [])
      .flat()
      .filter((v): v is string => typeof v === "string" && v.trim() !== "");

    const highestThisMonth = ids
      .filter((id) => id.startsWith(prefix))
      .map((id) => parseInt(id.slice(prefix.length), 10))
      .filter((n) => !isNaN(n))
      .reduce((max, n) => Math.max(max, n), 0);

    return `${prefix}${highestThisMonth + 1}`;
  } catch {
    return `${prefix}1`;
  }
}

/**
 * Writes new orders to the sheet.
 * Skips duplicates by shipment number (column E).
 * Auto-generates sequential order IDs in column C.
 */
export async function writeOrders(orders: Order[]): Promise<void> {
  if (orders.length === 0) {
    console.log("ℹ️  No orders to write");
    return;
  }

  const existingShipmentNos = await getExistingShipmentNumbers();
  const newOrders = orders.filter((o) => !existingShipmentNos.has(o.orderNo));

  if (newOrders.length === 0) {
    console.log("✅ All orders already exist in sheet — nothing to write");
    return;
  }

  const auth = await getAuthClient();
  const sheets = google.sheets({ version: "v4", auth });

  const nextId = await getNextOrderId();
  const prefix = nextId.match(/^[A-Za-z]+/)?.[0] ?? "N";
  let nextNumber = parseInt(nextId.slice(prefix.length), 10);

  // Each row: C=No, D=Tarih, E=Teslimat, F=Adet, G=Fiyat, H=ProductName, I=Resmi
  // Columns J–S are formulas or manual — script never touches them
  const rows = newOrders.map((o) => [
    `${prefix}${nextNumber++}`, // C — No (auto-generated)
    o.date,                      // D — Tarih
    o.orderNo,                   // E — Teslimat (shipment no)
    o.quantity,                  // F — Adet
    o.price,                     // G — Fiyat (TL)
    o.productName,               // H — Product name
    o.photoUrl,                  // I — Resmi (photo URL)
  ]);

  await sheets.spreadsheets.values.append({
    spreadsheetId: config.google.sheetId,
    range: `${config.google.sheetTab}!C:I`,
    valueInputOption: "USER_ENTERED",
    insertDataOption: "INSERT_ROWS",
    requestBody: { values: rows },
  });

  console.log(`✅ Written ${newOrders.length} new orders to Google Sheets`);
  newOrders.forEach((o, i) => {
    const id = `${prefix}${parseInt(nextId.slice(prefix.length), 10) + i}`;
    console.log(`   → [${id}] [${o.site}] ${o.orderNo} — ${o.productName}`);
  });
}
