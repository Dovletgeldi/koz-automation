// src/dateUtils.ts
// ─────────────────────────────────────────────────────────────────
// Shared date helpers used by all scrapers.
// ─────────────────────────────────────────────────────────────────

const TURKISH_MONTHS: Readonly<Record<string, string>> = {
  Ocak: "01",   Şubat: "02", Mart: "03",   Nisan: "04",
  Mayıs: "05",  Haziran: "06", Temmuz: "07", Ağustos: "08",
  Eylül: "09",  Ekim: "10",  Kasım: "11",  Aralık: "12",
};

/**
 * Converts "22 Nisan 2026" → "22.04.2026".
 * Returns the original string if it cannot be parsed.
 */
export function convertTurkishDate(text: string): string {
  const [rawDay, monthName, year] = text.trim().split(" ");
  if (!rawDay || !monthName || !year) return text;

  const month = TURKISH_MONTHS[monthName];
  if (!month) return text;

  return `${rawDay.padStart(2, "0")}.${month}.${year}`;
}

/**
 * Parses "DD.MM.YYYY" → Date at midnight local time.
 * Returns an invalid Date if the string is malformed.
 */
export function parseSheetDate(str: string): Date {
  const [day, month, year] = str.split(".");
  if (!day || !month || !year) return new Date(NaN);
  return new Date(`${year}-${month}-${day}T00:00:00`);
}

/**
 * Returns a Date set to midnight, N days ago from now.
 */
export function getCutoffDate(daysBack: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - daysBack);
  d.setHours(0, 0, 0, 0);
  return d;
}
