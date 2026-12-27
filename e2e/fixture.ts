import { type Page, expect } from "@playwright/test";
import { rmSync } from "node:fs";
import {
  deal,
  random,
  replay,
  visible,
  controller,
  step,
  label,
  type State,
} from "../src/rules";
import { decide } from "../src/bot";
export const testBackup = "test-results/backups/progress.json";
export function resetBackup() {
  rmSync(testBackup, { force: true });
}
export function fixture(n: number, mode = "标准", actions: string[] = []) {
  return {
    initial: deal(n, random(n)),
    mode,
    actions,
    system: "自然制 1.0",
    rules: "CN2018-1",
    id: String(n),
    time: n,
    done: false,
    version: actions.length,
  };
}
export async function load(
  page: Page,
  n: number,
  mode = "标准",
  actions: string[] = [],
) {
  await page.goto("/");
  await page.locator(".brand").waitFor();
  const g = fixture(n, mode, actions);
  await page.evaluate(async (game) => {
    const open = indexedDB.open("bridgelab");
    await new Promise<void>((resolve, reject) => {
      open.onsuccess = () => {
        const tx = open.result.transaction(["games", "book"], "readwrite");
        tx.objectStore("games").put(game, game.id);
        tx.objectStore("book").put(
          {
            page: "table",
            active: game.id,
            lesson: 0,
            progress: {},
            cursor: 0,
            quiz: [],
          },
          1,
        );
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  }, g);
  await page.reload();
  await page.locator(".felt").waitFor();
  return replay(g.initial, actions).at(-1)!;
}
export const pick = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();
export async function finish(page: Page, s: State) {
  while (s.phase !== "done") {
    const a = decide(visible(s, controller(s))).a;
    if (controller(s) === 2) {
      if (s.phase === "bid" && Number(a[0]) > 1) await pick(page, a[0]);
      await pick(page, label(a));
    }
    s = step(s, a);
  }
  await expect(page.getByText("复盘本副")).toBeVisible();
  return s;
}
