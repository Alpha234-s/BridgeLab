import { test, expect } from "@playwright/test";
import { exam, taskFor, chapters } from "../src/course";
import { historyOf } from "../src/model";
import { label } from "../src/rules";
import { finish, pick, resetBackup } from "./fixture";
test.beforeEach(resetBackup);

test("课程实操、连续独立掌握与毕业", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/");
  await page.getByText("学习桥牌").click();
  await pick(page, "课程目录");
  for (const name of [
    "跟牌",
    "缺门",
    "目标墩数",
    "开叫",
    "自然应叫",
    "再叫",
    "高花转移",
  ]) {
    const chapter = chapters.find((x) => x.slice(1).includes(name))!;
    const summary = page.locator("summary").filter({ hasText: chapter[0] });
    const row = page
      .locator(".line")
      .filter({ has: page.getByRole("button", { name, exact: true }) });
    if (!(await row.isVisible())) await summary.click();
    await row.getByText("直接测验").click();
    for (let i = 1; i <= 3; i++) {
      const task = taskFor(name, i);
      if (name === "目标墩数")
        await expect(page.locator(".bar")).not.toContainText("目标");
      if (task.kind === "bid" && +task.answer[0] > 1)
        await pick(page, task.answer[0]);
      await pick(page, label(task.answer));
      if (i < 3) await pick(page, "换牌验证");
    }
    await expect(page.locator("aside small")).toContainText("已掌握");
    await pick(page, "课程");
  }
  await expect(page.getByText("毕业进度")).toBeVisible();
  for (const n of [4, 3, 5]) {
    await page
      .locator(".item")
      .filter({ hasText: "第 " + n + " 副" })
      .click();
    await pick(page, "快速出牌");
    await finish(page, historyOf(exam(n)).at(-1)!);
    await pick(page, "课程");
  }
  await expect(page.getByText("已达到毕业条件")).toBeVisible();
  await page.reload();
  await expect(page.getByText("已达到毕业条件")).toBeVisible();
});
