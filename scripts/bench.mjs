import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const [k, v] = arg.replace(/^--/, "").split("=");
    return [k, v ?? "true"];
  }),
);

const RUNS = Math.max(1, Number(args.runs ?? 3));
const TARGET_LAB = args.lab ?? "all";
const DEFAULT_PORT = 3099;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(2))
    : Number(sorted[mid].toFixed(2));
}

async function isReachable(url) {
  try {
    const res = await fetch(url);
    return res.ok;
  } catch {
    return false;
  }
}

async function ensureServer() {
  if (args.url) {
    return { baseUrl: args.url, stop: async () => {} };
  }
  if (await isReachable("http://localhost:3000")) {
    return { baseUrl: "http://localhost:3000", stop: async () => {} };
  }

  const baseUrl = `http://localhost:${DEFAULT_PORT}`;
  const child = spawn("npx", ["next", "start", "-p", String(DEFAULT_PORT)], {
    stdio: "ignore",
    detached: false,
  });

  for (let i = 0; i < 40; i += 1) {
    if (await isReachable(baseUrl)) {
      return {
        baseUrl,
        stop: async () => {
          child.kill("SIGTERM");
        },
      };
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  child.kill("SIGTERM");
  throw new Error(
    "Gagal menjalankan `next start`. Pastikan `npm run build` sudah dijalankan.",
  );
}

async function setupCleanPage(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  await context.addInitScript(() => {
    window.__bench = { cls: 0, longTasks: 0, maxLongTaskMs: 0 };
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__bench.cls += entry.value;
          }
        }
      }).observe({ type: "layout-shift", buffered: true });

      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__bench.longTasks += 1;
          if (entry.duration > window.__bench.maxLongTaskMs) {
            window.__bench.maxLongTaskMs = entry.duration;
          }
        }
      }).observe({ type: "longtask", buffered: true });
    } catch {
      // Ignore unsupported PerformanceObserver entries
    }
  });

  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  return { context, page, cdp };
}

async function getCdpMetrics(cdp) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
}

function diffCdp(before, after) {
  return {
    scriptMs: Number(
      (((after.ScriptDuration ?? 0) - (before.ScriptDuration ?? 0)) * 1000).toFixed(2),
    ),
    taskMs: Number(
      (((after.TaskDuration ?? 0) - (before.TaskDuration ?? 0)) * 1000).toFixed(2),
    ),
  };
}

async function readRenderCounters(page) {
  return page.evaluate(() => {
    const nodes = document.querySelectorAll('[data-testid^="render-counter-"]');
    const counts = {};
    for (const el of nodes) {
      const key = el
        .getAttribute("data-testid")
        ?.replace("render-counter-", "");
      const match = el.textContent?.match(/(\d+)x/);
      if (key && match) counts[key] = Number(match[1]);
    }
    return counts;
  });
}

async function switchModeIfNeeded(page, mode) {
  if (mode === "optimized") {
    await page.getByRole("button", { name: /Optimized Mode/i }).click();
    await page.waitForTimeout(150);
  }
}

async function runLab01(browser, baseUrl, mode) {
  const { context, page, cdp } = await setupCleanPage(browser);
  try {
    await page.goto(`${baseUrl}/exp/01-query-cache`, { waitUntil: "networkidle" });
    await switchModeIfNeeded(page, mode);
    const before = await getCdpMetrics(cdp);
    await page.getByRole("button", { name: /Simulate 20 Users Burst/i }).click();
    await page.waitForFunction(
      () => !document.body.innerText.includes("Simulating 20 Users..."),
      { timeout: 30000 },
    );
    const after = await getCdpMetrics(cdp);
    const obs = await page.evaluate(() => window.__bench);
    const { httpRequests, networkTimeMs } = await page.evaluate(() => {
      const reqText = document.querySelector('[data-testid="http-total-count"]')?.textContent ?? "";
      const msText = document.querySelector('[data-testid="http-total-ms"]')?.textContent ?? "";
      const reqMatch = reqText.match(/(\d+)/);
      const msMatch = msText.match(/(\d+)/);
      return {
        httpRequests: reqMatch ? Number(reqMatch[1]) : 0,
        networkTimeMs: msMatch ? Number(msMatch[1]) : 0,
      };
    });
    return { httpRequests, networkTimeMs, ...diffCdp(before, after), cls: Number(obs.cls.toFixed(4)) };
  } finally {
    await context.close();
  }
}

async function runLab02(browser, baseUrl, mode) {
  const { context, page, cdp } = await setupCleanPage(browser);
  try {
    await page.goto(`${baseUrl}/exp/02-table-rerender`, { waitUntil: "networkidle" });
    await switchModeIfNeeded(page, mode);
    const before = await getCdpMetrics(cdp);
    await page.getByRole("button", { name: /Simulate 10-Step Burst/i }).click();
    await page.waitForFunction(
      () => !document.body.innerText.includes("Running Burst..."),
      { timeout: 15000 },
    );
    const after = await getCdpMetrics(cdp);
    const obs = await page.evaluate(() => window.__bench);
    const rowCommits = await page.evaluate(() => {
      const m = document.body.innerText.match(/Total Row Commits\s*([\d,]+)/i);
      return m ? Number(m[1].replace(/,/g, "")) : 0;
    });
    return { rowCommits, ...diffCdp(before, after), cls: Number(obs.cls.toFixed(4)) };
  } finally {
    await context.close();
  }
}

async function runLab03(browser, baseUrl, mode) {
  const { context, page, cdp } = await setupCleanPage(browser);
  try {
    const targetPath =
      mode === "optimized"
        ? "/exp/03-bundle-splitting/optimized"
        : "/exp/03-bundle-splitting/broken";
    const before = await getCdpMetrics(cdp);
    await page.goto(`${baseUrl}${targetPath}`, { waitUntil: "networkidle" });
    const after = await getCdpMetrics(cdp);
    const obs = await page.evaluate(() => window.__bench);
    const jsKb = await page.evaluate(() => {
      const entries = performance
        .getEntriesByType("resource")
        .filter((e) => e.name.includes("/_next/static/") && e.name.endsWith(".js"));
      const totalBytes = entries.reduce((s, e) => s + (e.encodedBodySize || 0), 0);
      return Number((totalBytes / 1024).toFixed(1));
    });
    return { jsTransferKb: jsKb, ...diffCdp(before, after), cls: Number(obs.cls.toFixed(4)) };
  } finally {
    await context.close();
  }
}

async function runLab04(browser, baseUrl, mode) {
  const { context, page, cdp } = await setupCleanPage(browser);
  try {
    await page.goto(`${baseUrl}/exp/04-form-rerender`, { waitUntil: "networkidle" });
    await switchModeIfNeeded(page, mode);
    const before = await getCdpMetrics(cdp);
    await page.getByRole("button", { name: /Simulate 20 Keystrokes/i }).click();
    await page.waitForFunction(
      () => !document.body.innerText.includes("Simulating 20 Keystrokes"),
      { timeout: 10000 },
    );
    const after = await getCdpMetrics(cdp);
    const counters = await readRenderCounters(page);
    const obs = await page.evaluate(() => window.__bench);
    return {
      formRootRenders: counters["Form Root"] ?? counters.FormRoot ?? 0,
      supplierNameRenders: counters["Field:supplierName"] ?? counters.SupplierName ?? 0,
      ...diffCdp(before, after),
      cls: Number(obs.cls.toFixed(4)),
    };
  } finally {
    await context.close();
  }
}

async function runLab05(browser, baseUrl, mode) {
  const { context, page, cdp } = await setupCleanPage(browser);
  try {
    await page.goto(`${baseUrl}/exp/05-polling-isolation`, { waitUntil: "networkidle" });
    await switchModeIfNeeded(page, mode);
    if (mode === "broken") {
      const loadBtn = page.getByRole("button", { name: /Load Pages 1/i });
      if (await loadBtn.isVisible()) {
        await loadBtn.click();
        await page.waitForTimeout(300);
      }
    }
    const before = await getCdpMetrics(cdp);
    await page.getByRole("button", { name: /Simulate 5x Poll Cycles/i }).click();
    await page.waitForTimeout(700);
    const after = await getCdpMetrics(cdp);
    const counters = await readRenderCounters(page);
    const obs = await page.evaluate(() => window.__bench);
    return {
      headerRootRenders: counters["HeaderMenu Root"] ?? counters.HeaderMenuRoot ?? 0,
      ...diffCdp(before, after),
      cls: Number(obs.cls.toFixed(4)),
    };
  } finally {
    await context.close();
  }
}

async function runLab06(browser, baseUrl, mode) {
  const { context, page, cdp } = await setupCleanPage(browser);
  try {
    await page.goto(`${baseUrl}/exp/06-jotai-granularity`, { waitUntil: "networkidle" });
    await switchModeIfNeeded(page, mode);
    const before = await getCdpMetrics(cdp);
    await page.getByRole("button", { name: /Simulasi 1: Toggle Baris #1/i }).click();
    await page.waitForTimeout(200);
    const after = await getCdpMetrics(cdp);
    const counters = await readRenderCounters(page);
    const obs = await page.evaluate(() => window.__bench);
    const rowCommits = await page.evaluate(() => {
      const text = document.querySelector('[data-testid="total-row-renders"]')?.textContent ?? "";
      const m = text.match(/([\d,]+)x/);
      return m ? Number(m[1].replace(/,/g, "")) : 0;
    });
    return {
      containerRootRenders: counters.ContainerRoot ?? 0,
      rowCommits,
      ...diffCdp(before, after),
      cls: Number(obs.cls.toFixed(4)),
    };
  } finally {
    await context.close();
  }
}

async function runLab07(browser, baseUrl, mode) {
  const { context, page, cdp } = await setupCleanPage(browser);
  try {
    await page.goto(`${baseUrl}/exp/07-zustand-selector`, { waitUntil: "networkidle" });
    await switchModeIfNeeded(page, mode);
    const before = await getCdpMetrics(cdp);
    await page.getByRole("button", { name: /Simulasi Burst/i }).click();
    await page.waitForTimeout(150);
    const after = await getCdpMetrics(cdp);
    const counters = await readRenderCounters(page);
    const obs = await page.evaluate(() => window.__bench);
    const componentKeys = [
      "WorkspaceToolbar",
      "HeaderMenu",
      "SessionTimeout",
      "LoginContainer",
      "PlantRoleSummary",
      "EDeliveryNote",
    ];
    const totalRenders = componentKeys.reduce((sum, k) => sum + (counters[k] ?? 0), 0);
    return {
      totalRenders,
      sessionTimeoutRenders: counters.SessionTimeout ?? 0,
      ...diffCdp(before, after),
      cls: Number(obs.cls.toFixed(4)),
    };
  } finally {
    await context.close();
  }
}

async function runLab08(browser, baseUrl, mode) {
  const { context, page, cdp } = await setupCleanPage(browser);
  try {
    await page.goto(`${baseUrl}/exp/08-query-waterfall`, { waitUntil: "networkidle" });
    await page.waitForFunction(
      () => !document.body.innerText.includes("Total Load Time: Loading..."),
      { timeout: 10000 },
    );
    const before = await getCdpMetrics(cdp);
    if (mode === "optimized") {
      await page.getByRole("button", { name: /Optimized Mode/i }).click();
    } else {
      await page.getByRole("button", { name: /Jalankan Fetch Ulang/i }).click();
    }
    await page.waitForFunction(
      () => /Total Load Time:\s*\d+\s*ms/.test(document.body.innerText),
      { timeout: 10000 },
    );
    const after = await getCdpMetrics(cdp);
    const obs = await page.evaluate(() => window.__bench);
    const totalLoadMs = await page.evaluate(() => {
      const m = document.body.innerText.match(/Total Load Time:\s*(\d+)\s*ms/);
      return m ? Number(m[1]) : 0;
    });
    return { totalLoadMs, ...diffCdp(before, after), cls: Number(obs.cls.toFixed(4)) };
  } finally {
    await context.close();
  }
}

const RUNNERS = {
  "01": runLab01,
  "02": runLab02,
  "03": runLab03,
  "04": runLab04,
  "05": runLab05,
  "06": runLab06,
  "07": runLab07,
  "08": runLab08,
};

function summarizeRuns(samples) {
  const keys = Object.keys(samples[0]);
  return Object.fromEntries(keys.map((k) => [k, median(samples.map((s) => s[k]))]));
}

async function main() {
  const { baseUrl, stop } = await ensureServer();
  const browser = await chromium.launch({ channel: "chrome", headless: true });

  const results = {
    timestamp: new Date().toISOString(),
    baseUrl,
    runsPerMode: RUNS,
    labs: {},
  };

  try {
    const labsToRun =
      TARGET_LAB === "all"
        ? Object.keys(RUNNERS)
        : [TARGET_LAB.padStart(2, "0")];

    for (const lab of labsToRun) {
      const runner = RUNNERS[lab];
      if (!runner) {
        console.warn(`Lab ${lab} belum terdaftar di runner.`);
        continue;
      }
      const brokenSamples = [];
      const optSamples = [];
      for (let i = 0; i < RUNS; i += 1) {
        brokenSamples.push(await runner(browser, baseUrl, "broken"));
        optSamples.push(await runner(browser, baseUrl, "optimized"));
      }
      results.labs[lab] = {
        broken: summarizeRuns(brokenSamples),
        optimized: summarizeRuns(optSamples),
      };
    }
  } finally {
    await browser.close();
    await stop();
  }

  const outDir = path.join(process.cwd(), "benchmarks");
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, "latest.json");
  await fs.writeFile(outPath, JSON.stringify(results, null, 2));

  console.log(`\nBenchmark selesai (${RUNS}x runs per mode, median) — ${baseUrl}`);
  for (const [lab, data] of Object.entries(results.labs)) {
    console.log(`\n[Lab ${lab}]`);
    console.log("  Broken   :", data.broken);
    console.log("  Optimized:", data.optimized);
  }
  console.log(`\nSaved: ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
