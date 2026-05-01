// src/scheduler.ts
// ─────────────────────────────────────────────────────────────────
// Keeps the process alive and triggers the runner on schedule.
//
// Start:    node dist/scheduler.js
// With PM2: pm2 start dist/scheduler.js --name koz-tracker
// ─────────────────────────────────────────────────────────────────

import { execSync } from "child_process";
import path from "path";
import cron from "node-cron";
import { config } from "./config";

const RUNNER = path.join(__dirname, "index.js");

function runNow(): void {
  try {
    execSync(`node "${RUNNER}"`, { stdio: "inherit" });
  } catch (err) {
    console.error("❌ Run failed:", err instanceof Error ? err.message : err);
  }
}

console.log("═══════════════════════════════════════════════");
console.log("⏰ KöZ Order Tracker — Scheduler started");
console.log(`📅 Schedule: ${config.scheduler.cronSchedule}`);
console.log("═══════════════════════════════════════════════\n");

cron.schedule(config.scheduler.cronSchedule, () => {
  console.log(`\n⏰ Cron triggered at ${new Date().toLocaleString("tr-TR")}`);
  runNow();
});

// Run once on startup
console.log("▶️  Running once now on startup...\n");
runNow();
