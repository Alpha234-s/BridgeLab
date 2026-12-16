import { test, expect } from "@playwright/test";
import { finish, load, pick } from "./fixture";
test("从竞叫到做庄、结算和分支", async ({ page }) => {
  const s = await load(page, 4);
  await pick(page, "快速出牌");
  const t = await finish(page, s);
  expect(t.contract?.d).toBe(2);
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
