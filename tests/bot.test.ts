import { expect, test } from "vitest";
import {
  deal,
  random,
  legal,
  start,
  step,
  controller,
  visible,
  partner,
  replay,
  deck,
} from "../src/rules";
import { decide } from "../src/bot";
import { topics, taskFor, finishTrick, exam, graduates } from "../src/course";
import { historyOf } from "../src/model";

test("交换不可见手牌，明手始终由庄家决策", () => {
  for (let i = 1; i <= 48; i++) {
    let s = start(deal(i, random(i)));
    while (s.phase !== "done") {
      const p = controller(s),
        view = visible(s, p);
      const hidden = view.hands.flatMap((h, j) => (h.length ? [] : [j]));
      const [a, b] = hidden;
      const copy = s.hands.map((h) => h.slice());
      if (copy[a].length && copy[b]?.length)
        [copy[a][0], copy[b][0]] = [copy[b][0], copy[a][0]];
      const swapped = visible({ ...s, hands: copy }, p);
      expect(swapped).toEqual(view);
      expect(Object.keys(view)).not.toContain("seed");
      if (s.contract && s.turn === partner(s.contract.d))
        expect(p).toBe(s.contract.d);
      const choice = decide(view);
      expect(decide(swapped)).toEqual(choice);
      expect(legal(s)).toContain(choice.a);
      s = step(s, choice.a);
    }
  }
});
test("课程逐题有合法解与独立牌例", () => {
  for (const t of topics.slice(0, -2)) {
    const hands = new Set();
    for (let i = 0; i < 8; i++) {
      const task = taskFor(t, i);
      hands.add(task.s.hands[2].join(""));
      const { s, answer, kind } = task;
      const cards = s.hands.flat().concat(s.plays.map((x) => x.c));
      expect(new Set(cards).size, t).toBe(cards.length);
      if (kind === "play") {
        const after = finishTrick(task, answer);
        if (["赢墩", "将吃", "超将吃"].includes(t)) expect(after.turn).toBe(2);
      }
      if (kind === "bid") expect(legal(s)).toContain(answer);
      if (kind === "choice") expect(task.options).toContain(answer);
    }
    expect(hands.size, t).toBeGreaterThanOrEqual(4);
  }
  const s = taskFor(topics[0], 0).s;
  expect(new Set([...s.hands.flat(), ...s.plays.map((p) => p.c)])).toEqual(
    new Set(deck),
  );
});
test("固定牌例竞叫、首攻、做庄与防守", () => {
  const scenario = (n: number, actions: string[]) =>
    replay(deal(n, random(n)), actions).at(-1)!;
  const s = scenario(4, exam(4).actions);
  expect(decide(visible(s, 3)).a).toBe("♠Q");
  const third = taskFor("超将吃", 1).s;
  expect(decide(visible(third, 2)).a).toBe(taskFor("超将吃", 1).answer);
  const defense = { ...third, contract: { ...third.contract!, d: 3 } };
  expect(decide(visible(defense, 2)).a).toBe(taskFor("超将吃", 1).answer);
  expect(decide(visible(taskFor("开叫", 0).s, 2)).a).toBe("1NT");
  expect(decide(visible(taskFor("接受转移", 0).s, 2)).a).toBe("2♠");
});
test("考核从首攻开始，角色覆盖与排除", () => {
  const games = [4, 3, 5, 7].map((n) => exam(n));
  expect(games.map((g) => historyOf(g).at(-1)!.contract?.d)).toEqual([
    2, 3, 2, 1,
  ]);
  const done = games.map((g) => ({ ...g, done: true }));
  expect(
    graduates([
      ...done,
      ...done,
      { ...done[0], mode: "分支" },
      { ...done[0], mode: "标准", actions: ["P", "P", "P", "P"] },
    ]),
  ).toHaveLength(4);
});
