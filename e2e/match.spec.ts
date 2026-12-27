import { test, expect } from "@playwright/test";
import { finish, load, pick, resetBackup } from "./fixture";
test.beforeEach(resetBackup);
test("从竞叫到做庄、结算和分支", async ({ page }) => {
  const s = await load(page, 4);
  await pick(page, "快速出牌");
  const t = await finish(page, s);
  expect(t.contract?.d).toBe(2);
  await expect(page.getByText("南北方赢")).toBeVisible();
  await expect(page.getByText(/目标 10 墩 · 实得 10 墩/)).toBeVisible();
  await pick(page, "复盘本副");
  await pick(page, "上个决策");
  await pick(page, "上个决策");
  await pick(page, "从这里重打");
  await expect(page.getByText("返回原局")).toBeVisible();
  await page.locator(".hand button").last().click();
  await pick(page, "返回原局");
  await expect(page.getByText("从这里重打")).toBeVisible();
});

test("练习悔牌，双击和刷新", async ({ page }) => {
  await load(page, 3, "练习");
  await pick(page, "决策提示");
  await expect(page.getByRole("status")).toContainText("可选");
  await page.getByRole("button", { name: "不叫", exact: true }).dblclick();
  await expect(page.locator(".calls span")).toHaveCount(3);
  await page.reload();
  await expect(page.getByText("请选择叫品")).toBeVisible();
  await expect(page.locator(".calls span")).toHaveCount(6);
  await pick(page, "悔牌");
  await expect(page.locator(".calls span")).toHaveCount(2);
  await page.waitForTimeout(800);
  await expect(page.getByText("请选择叫品")).toBeVisible();
});
test("全不叫与标准限制", async ({ page }) => {
  await load(page, 23);
  await expect(page.getByText(/决策提示|悔牌/)).toHaveCount(0);
  await pick(page, "不叫");
  await expect(page.getByText("四家全不叫")).toBeVisible();
  await expect(
    page.getByText("没有定约，不打牌。双方均为 0 分。"),
  ).toBeVisible();
});
test("明手暂停与快速看完", async ({ page }) => {
  await load(page, 1, "标准", ["1♠", "P", "2♦", "P", "2NT", "P", "P", "P"]);
  await pick(page, "暂停观察");
  await expect(page.locator(".hand button")).toHaveCount(0);
  await page.waitForTimeout(600);
  await expect(page.locator(".played")).toHaveCount(0);
  await pick(page, "继续观察");
  await pick(page, "快速看完");
  await expect(page.getByText("复盘本副")).toBeVisible({ timeout: 12000 });
});
test("完整防守", async ({ page }) => {
  const s = await load(page, 3);
  await pick(page, "快速出牌");
  const t = await finish(page, s);
  expect(t.contract?.d).toBe(3);
  await expect(page.getByText("东西方赢")).toBeVisible();
  await expect(page.getByText(/庄家方多赢了 3 墩/)).toBeVisible();
});
test("超时降级，悔牌取消过期响应", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "Worker", {
      value: class {
        postMessage() {}
        terminate() {}
      },
    }),
  );
  await load(page, 3, "练习");
  await pick(page, "不叫");
  await expect(page.getByRole("alert")).toContainText("降级");
  await pick(page, "悔牌");
  await page.waitForTimeout(2100);
  await expect(page.locator(".calls span")).toHaveCount(2);
});

test("完成分支后原局、可见信息和正式统计保持独立", async ({ page }) => {
  const s = await load(page, 4);
  await pick(page, "快速出牌");
  const t = await finish(page, s);
  const original = t.calls.concat(t.plays.map((x) => x.c));
  await pick(page, "复盘本副");
  await pick(page, "上个决策");
  await expect(page.locator(".revealed")).toHaveCount(0);
  await pick(page, "切换全牌分析");
  await expect(page.locator(".revealed")).toHaveCount(3);
  await pick(page, "返回当时视角");
  await pick(page, "从这里重打");
  await page.locator(".hand button").first().click();
  await expect(page.getByText("复盘本副")).toBeVisible();
  await pick(page, "返回原局");
  await pick(page, "对战大厅");
  await page.getByText("正式统计 · 1 副").click();
  await expect(page.getByText("样本 1 副")).toBeVisible();
  const log = await page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const open = indexedDB.open("bridgelab");
        open.onsuccess = () => {
          const get = open.result
            .transaction("games")
            .objectStore("games")
            .get("4");
          get.onsuccess = () => resolve(get.result.actions);
        };
      }),
  );
  expect(log).toEqual(original);
});
