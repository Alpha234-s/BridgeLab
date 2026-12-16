import { test, expect } from "vitest";
import { analysis, summarize, evidence } from "../src/review";
import { game, historyOf } from "../src/model";
import { visible, controller, step } from "../src/rules";
import { decide, advise } from "../src/bot";
test("只统计标准原局，未知叫牌不算偏离，复盘不使用暗牌", () => {
  const g = game("标准", 3, 3);
  let s = historyOf(g)[0];
  const hidden = s.hands.slice();
  [hidden[1], hidden[3]] = [hidden[3], hidden[1]];
  expect(evidence({ ...s, hands: hidden }, "P")).toEqual(evidence(s, "P"));
  while (s.phase !== "done") {
    const { a } = decide(visible(s, controller(s)));
    g.actions.push(a);
    s = step(s, a);
  }
  g.done = true;
  const states = historyOf(g);
  const row = summarize([
    g,
    g,
    { ...g, id: "2", mode: "练习" },
    { ...g, id: "3", mode: "分支", origin: g.id },
    { ...g, id: "4", done: false },
  ]);
  expect(row).toHaveLength(1);
  expect(row[0].bids.some((x) => x.match === undefined)).toBe(true);
  expect(
    analysis(g, states).filter((x) => states[x.i].phase === "play"),
  ).toHaveLength(13);
});
test("干扰后取消转移", () => {
  const g = game("标准", 1, 6);
  g.actions = ["1NT", "2♣"];
  expect(advise(visible(historyOf(g).at(-1)!, 2)).key).toBeUndefined();
});
