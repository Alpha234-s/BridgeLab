import { test, expect } from "@playwright/test";
import { load, pick, resetBackup } from "./fixture";
import { exam } from "../src/course";
import { legal, label } from "../src/rules";
test.beforeEach(resetBackup);
for (const [width, height] of [
  [360, 800],
  [390, 844],
  [768, 1024],
  [1440, 900],
]) {
  test("截图、键盘与触摸 " + width, async ({ browser, baseURL }) => {
    const page = await browser.newPage({
      baseURL,
      viewport: { width, height },
      hasTouch: true,
      reducedMotion: "reduce",
    });
    async function snap(name: string) {
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.screenshot({
        path: "test-results/shots/" + width + "-" + name + ".png",
        fullPage: true,
      });
    }
    await page.goto("/");
    await page.locator(".gate").waitFor();
    await snap("home");
    await page.getByText("学习桥牌").tap();
    await snap("lesson");
    const trigger = page.getByRole("button", { name: "新手规则" });
    const guide = page.getByRole("dialog", { name: "新手规则" });
    const body = guide.getByRole("region", { name: "规则正文" });
    const close = guide.getByRole("button", { name: "收起规则" });
    const before = await page.evaluate(() => window.scrollY);
    await trigger.tap();
    await expect(guide).toBeVisible();
    await expect(body.locator("p").first()).toHaveCSS("font-size", "18px");
    expect(
      await body.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth && el.scrollHeight > el.clientHeight,
      ),
    ).toBe(true);
    await snap("guide-top");
    const top = await close.boundingBox();
    await body.press("End");
    await expect
      .poll(() => body.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    await expect(guide.getByText("整副牌怎么算赢？")).toBeInViewport();
    expect(await close.boundingBox()).toEqual(top);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await expect(guide.locator(".rank-order b")).toHaveText([
      "A",
      "K",
      "Q",
      "J",
      "10",
      "9",
      "8",
      "7",
      "6",
      "5",
      "4",
      "3",
      "2",
    ]);
    await expect(guide).toContainText("北家用 ♣K 赢墩");
    await guide.getByRole("button", { name: "红心为将" }).tap();
    await expect(guide).toContainText("东家用 ♥2 赢墩");
    await snap("guide");
    await close.tap();
    await expect(trigger).toBeFocused();
    await expect(guide).toBeHidden();
    await expect(page.locator(".example-cards")).toBeHidden();
    await expect(page.locator(".south button")).toHaveCount(3);
    await page.getByRole("button", { name: "♠Q" }).press("Enter");
    await expect(page.getByRole("status")).toContainText("赢墩");
    const s = await load(page, 7, "标准", exam(7).actions);
    await snap("play");
    await expect(page.locator(".south button")).toHaveCount(13);
    const cards = await page.locator(".south button").evaluateAll((nodes) =>
      nodes.map((n) => {
        const r = n.getBoundingClientRect();
        return n.contains(document.elementFromPoint(r.left + 8, r.top + 12));
      }),
    );
    expect(cards.every(Boolean)).toBe(true);
    const c = label(legal(s)[0]);
    await page
      .getByRole("button", { name: c, exact: true })
      .tap({ position: { x: 8, y: 12 } });
    await expect(page.locator(".south .paper")).toHaveCount(12);
    await snap("dummy");
    await pick(page, "对战大厅");
    await page.close();
  });
}
