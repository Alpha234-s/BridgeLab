import { test, expect } from "@playwright/test";
import { resetBackup } from "./fixture";
test.beforeEach(resetBackup);
test("第十一墩的三个选择", async ({ page }) => {
  await page.goto("/");
  await page.getByText("学习桥牌").click();
  const bar = page.locator(".bar"),
    hand = page.locator(".south button"),
    turn = page.locator(".turn");
  const pick = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await pick("♥A");
  await expect(page.getByRole("status")).toContainText("必须跟黑桃");
  await expect(hand).toHaveCount(3);
  await expect(bar).toContainText("南北 5　东西 5");
  await expect(turn).toContainText("第 11 墩 · 南家出牌");
  await pick("♠5");
  await expect(page.getByRole("status")).toContainText("东家用 ♠J");
  await expect(turn).toContainText("第 12 墩 · 东家领出");
  await expect(bar).toContainText("南北 5　东西 6");
  await expect(page.locator(".south .paper")).toHaveCount(2);
  await pick("回到这个选择");
  await pick("♠Q");
  await expect(page.getByRole("status")).toContainText("南家用 ♠Q");
  await expect(turn).toContainText("第 12 墩 · 南家领出");
  await expect(bar).toContainText("南北 6　东西 5");
  await expect(page.locator(".south .paper")).toHaveCount(2);
});

test("换花色、换位置、缺门和补习", async ({ page }) => {
  await page.goto("/");
  await page.getByText("学习桥牌").click();
  const pick = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await pick("♠Q");
  await pick("换牌验证");
  await expect(page.locator(".mark")).toHaveCount(0);
  await expect(page.locator(".played")).toHaveCount(2);
  await pick("♥Q");
  await pick("换牌验证");
  await pick("♦6");
  await expect(page.getByRole("status")).toContainText("缺门");
  await pick("换牌验证");
  await pick("♥A");
  await pick("♥A");
  await pick("换题补习");
  await expect(page.getByText(/一步示范/).first()).toBeVisible();
  await pick("跟着做");
  await page.reload();
  await expect(page.getByText("查看提示")).toBeVisible();
  await pick("♦Q");
  await expect(page.locator("aside small")).toContainText("0 / 3");
});

test("独立练习查规则按提示处理，查阅不改变题目", async ({ page }) => {
  await page.goto("/");
  await page.getByText("学习桥牌").click();
  await page.getByRole("button", { name: "♠Q" }).click();
  await page.getByRole("button", { name: "换牌验证" }).click();
  await page.getByText(/展开算提示/).click();
  await expect(page.getByRole("dialog", { name: "新手规则" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("status")).toContainText("这题看过规则");
  await expect(page.getByRole("button", { name: "新手规则" })).toBeFocused();
  await page.getByRole("button", { name: "♥Q" }).click();
  await expect(page.locator("aside small")).toContainText("0 / 3");
});
