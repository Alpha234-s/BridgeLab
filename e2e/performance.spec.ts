import { test, expect } from "@playwright/test";
import { load, finish, pick, resetBackup } from "./fixture";
import os from "node:os";
test("本机生产构建性能分布", async ({ browser, baseURL }) => {
  test.setTimeout(150000);
  const stats: Record<string, number[]> = {};
  const add = (key: string, ...nums: number[]) => {
    (stats[key] ??= []).push(...nums);
  };
  for (let i = 0; i < 6; i++) {
    resetBackup();
    const page = await browser.newPage({
      baseURL,
      viewport: { width: 1440, height: 900 },
    });
    await page.addInitScript(() => {
      new PerformanceObserver((list) => {
        const lcp = list.getEntries().at(-1)!.startTime;
        performance.clearMeasures("lcp");
        performance.measure("lcp", { start: 0, end: lcp });
      }).observe({ type: "largest-contentful-paint", buffered: true });
      document.addEventListener(
        "click",
        (e) => {
          const start = e.timeStamp;
          const review = (e.target as HTMLElement).textContent?.includes(
            "上一步",
          );
          requestAnimationFrame(() =>
            setTimeout(() => {
              performance.measure(review ? "review-step" : "feedback", {
                start,
              });
            }, 0),
          );
        },
        true,
      );
      let prev = 0;
      function frame(t: number) {
        if (
          prev &&
          document.querySelector(".felt") &&
          document.getAnimations().some((a) => a instanceof CSSAnimation)
        )
          performance.measure("frame", { start: prev, end: t });
        prev = t;
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    for (const kind of ["cold", "warm"]) {
      await page.goto("/");
      await page.locator(".home").waitFor();
      await page.waitForFunction(
        () => performance.getEntriesByName("lcp").length > 0,
      );
      await page.waitForTimeout(220);
      add(
        kind,
        await page.evaluate(
          () => performance.getEntriesByName("lcp").at(-1)!.duration,
        ),
      );
    }
    const s = await load(page, [4, 3, 1, 5, 7, 10][i]);
    await pick(page, "快速出牌");
    await finish(page, s);
    await pick(page, "复盘本副");
    for (let k = 0; k < 12; k++) await pick(page, "上一步");
    await page.waitForTimeout(100);
    const data = await page.evaluate(() =>
      performance
        .getEntriesByType("measure")
        .map((x) => ({ key: x.name, ms: x.duration })),
    );
    for (const { key, ms } of data) if (key !== "lcp") add(key, ms);
    await page.close();
  }
  const limits: Record<string, number> = {
    cold: 2500,
    warm: 2500,
    feedback: 50,
    "review-step": 100,
    rules: 10,
    ai: 800,
    "ai-multi": 2000,
    analysis: 5000,
  };
  console.log(os.version(), os.cpus()[0].model, browser.version());
  const report: Record<
    string,
    { n: number; p50: number; p95: number; max: number }
  > = {};
  for (const [key, data] of Object.entries(stats)) {
    data.sort((a, b) => a - b);
    const q = (p: number) => +data[Math.ceil(data.length * p) - 1].toFixed(2);
    report[key] = { n: data.length, p50: q(0.5), p95: q(0.95), max: q(1) };
  }
  console.log(JSON.stringify(report));
  expect(report.frame.n).toBeGreaterThan(0);
  for (const [key, limit] of Object.entries(limits))
    expect.soft(report[key].p95, key).toBeLessThanOrEqual(limit);
});
