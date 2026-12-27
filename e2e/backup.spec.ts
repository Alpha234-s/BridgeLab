import { test, expect } from "@playwright/test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { type Backup, backupPath } from "../src/backup";
import { load, pick, testBackup, resetBackup } from "./fixture";

test.beforeEach(resetBackup);

function read(): Backup | undefined {
  if (existsSync(testBackup))
    return JSON.parse(readFileSync(testBackup, "utf8"));
}

test("写入真实文件，空浏览器恢复进度与未完局", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.goto("/");
  await page.getByText("学习桥牌").click();
  await pick(page, "♠5");
  await expect.poll(() => read()?.book.progress[0]?.played).toBe("♠5");
  const next = await browser.newPage({ baseURL });
  await next.goto("/");
  await expect(next.getByRole("status")).toContainText("东家用 ♠J");
  await next.close();
  await load(page, 3, "练习");
  await pick(page, "不叫");
  await expect(page.getByText("请选择叫品")).toBeVisible();
  await expect.poll(() => read()?.games[0]?.actions.length).toBe(4);
  const again = await browser.newPage({ baseURL });
  await again.goto("/");
  await expect(again.locator(".calls span")).toHaveCount(6);
  await expect(again.getByText("请选择叫品")).toBeVisible();
  await pick(again, "悔牌");
  await expect.poll(() => read()?.games[0]?.actions.length).toBe(0);
  await again.close();
});

test("损坏的文件不覆盖浏览器记录，也不被静默替换", async ({ page }) => {
  await page.goto("/");
  await page.getByText("学习桥牌").click();
  await pick(page, "♠Q");
  await expect.poll(() => read()?.book.progress[0]?.passed).toBe(true);
  writeFileSync(testBackup, "broken");
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("备份失败");
  await expect(page.getByRole("status")).toContainText("南家用 ♠Q");
  const failed = page.waitForResponse(
    (r) => r.url().endsWith(backupPath) && r.request().method() === "PUT",
  );
  await pick(page, "换牌验证");
  expect((await failed).status()).toBe(500);
  expect(readFileSync(testBackup, "utf8")).toBe("broken");
});

test("中断后从 IndexedDB 补写，旧窗口不能覆盖较新备份", async ({
  page,
  browser,
  baseURL,
}) => {
  await page.route("**/api/backup", (route) => route.abort());
  await page.goto("/");
  await page.getByText("学习桥牌").click();
  await pick(page, "♠Q");
  await expect(page.getByRole("alert")).toContainText("备份失败");
  await page.unroute("**/api/backup");
  await page.reload();
  await expect.poll(() => read()?.book.progress[0]?.played).toBe("♠Q");
  const old = await browser.newPage({ baseURL });
  await old.goto("/");
  await expect(old.getByRole("status")).toContainText("南家用 ♠Q");
  await pick(page, "换牌验证");
  await expect.poll(() => read()?.book.progress[0]?.index).toBe(1);
  await pick(old, "回到这个选择");
  await expect(old.getByRole("alert")).toContainText("冲突");
  await old.reload();
  await expect(old.getByRole("alert")).toContainText("冲突");
  expect(read()?.book.progress[0].index).toBe(1);
  await old.close();
});

test("拒绝无标识或跨站的请求与无效备份", async ({ request }) => {
  expect((await request.get(backupPath)).status()).toBe(403);
  const headers = { "X-BridgeLab": "backup" };
  expect(
    (
      await request.put(backupPath, {
        headers: { ...headers, Origin: "https://example.org" },
        data: {},
      })
    ).status(),
  ).toBe(403);
  expect((await request.put(backupPath, { headers, data: {} })).status()).toBe(
    400,
  );
  expect(existsSync(testBackup)).toBe(false);
});
