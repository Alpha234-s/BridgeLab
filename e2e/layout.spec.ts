import { test, expect } from "@playwright/test";
import { load, pick } from "./fixture";
import { exam } from "../src/course";
import { legal, label } from "../src/rules";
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
