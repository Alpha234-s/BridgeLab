import { expect, test } from "vitest";
import {
  board,
  deal,
  legal,
  random,
  replay,
  score,
  step,
  result,
  visible,
  winner,
  controller,
  start,
} from "../src/rules";
const deal1 = deal(1, random(1));
const run = (actions: string) => replay(deal1, actions.split(" ")).at(-1)!;
test("16 副循环", () => {
  for (let i = 0; i < 32; i++)
    expect(board(i + 1)).toEqual({
      n: i + 1,
      dealer: i % 4,
      vul: Number("0123123023013012"[i % 16]),
    });
});
test("竞叫顺序、加倍、再加倍与取代", () => {
  expect(() => step(start(deal1), "P", 1)).toThrow();
  expect(() => run("1♠ 1♥")).toThrow();
  expect(legal(run("1NT P"))).not.toContain("X");
  expect(legal(run("1NT P P"))).toContain("X");
  expect(legal(run("1NT X P"))).not.toContain("XX");
  expect(legal(run("1NT X P P"))).toContain("XX");
  expect(legal(run("1NT X XX"))).not.toContain("X");
  expect(run("1NT X XX P P P").contract?.m).toBe(4);
  expect(run("1NT X XX 2♣ P P P").contract?.m).toBe(1);
  expect(run("1NT P P X P P P").contract?.m).toBe(2);
  expect(result(run("P P P P")).ns).toBe(0);
  expect(run("P P P P").phase).toBe("done");
});
test("庄家、首攻、明手、跟牌", () => {
  const s = run("1♥ 1♠ 4♥ P P P");
  expect(s.contract?.d).toBe(0);
  expect(s.turn).toBe(1);
  expect(visible(s, 0).hands[2]).toEqual([]);
  const a = s.hands[1].find((c) => s.hands[2].some((x) => x[0] === c[0]))!;
  const t = step(s, a);
  expect(visible(t, 0).hands[2]).toHaveLength(13);
  expect(controller(t)).toBe(0);
  expect(() =>
    step(
      t,
      s.hands[2].find((c) => c[0] !== a[0])!,
    ),
  ).toThrow(/必须跟/);
  expect(
    legal({
      ...t,
      hands: [[], [], ["♣2", "♥2"].filter((x) => x[0] !== a[0]), []],
    }),
  ).toHaveLength(a[0] === "♣" || a[0] === "♥" ? 1 : 2);
});
test("将吃、超将吃与无将", () => {
  const t = ["♥A", "♠2", "♣A", "♠4"].map((c, p) => ({ c, p }));
  expect(winner(t, "♠").p).toBe(3);
  expect(winner(t, "NT").p).toBe(0);
});
// 独立查表，行按低花、高花、无将，每行按未加倍、加倍、再加倍排列，数值为正成总分。
const made = [
  [
    [70, 90, 110, 130, 400, 920, 1440],
    [140, 180, 470, 510, 550, 1090, 1630],
    [230, 560, 640, 720, 800, 1380, 1960],
  ],
  [
    [80, 110, 140, 420, 450, 980, 1510],
    [160, 470, 530, 590, 650, 1210, 1770],
    [520, 640, 760, 880, 1000, 1620, 2240],
  ],
  [
    [90, 120, 400, 430, 460, 990, 1520],
    [180, 490, 550, 610, 670, 1230, 1790],
    [560, 680, 800, 920, 1040, 1660, 2280],
  ],
  [
    [70, 90, 110, 130, 600, 1370, 2140],
    [140, 180, 670, 710, 750, 1540, 2330],
    [230, 760, 840, 920, 1000, 1830, 2660],
  ],
  [
    [80, 110, 140, 620, 650, 1430, 2210],
    [160, 670, 730, 790, 850, 1660, 2470],
    [720, 840, 960, 1080, 1200, 2070, 2940],
  ],
  [
    [90, 120, 600, 630, 660, 1440, 2220],
    [180, 690, 750, 810, 870, 1680, 2490],
    [760, 880, 1000, 1120, 1240, 2110, 2980],
  ],
];
const down = [
  [50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650],
  [100, 300, 500, 800, 1100, 1400, 1700, 2000, 2300, 2600, 2900, 3200, 3500],
  [200, 600, 1000, 1600, 2200, 2800, 3400, 4000, 4600, 5200, 5800, 6400, 7000],
  [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300],
  [200, 500, 800, 1100, 1400, 1700, 2000, 2300, 2600, 2900, 3200, 3500, 3800],
  [400, 1000, 1600, 2200, 2800, 3400, 4000, 4600, 5200, 5800, 6400, 7000, 7600],
];
test("复式原始分 2940 组合及东西庄家视角", () => {
  let count = 0;
  for (const v of [0, 1])
    for (const [j, m] of ([1, 2, 4] as const).entries())
      for (const [k, strain] of ["♣", "♦", "♥", "♠", "NT"].entries())
        for (let l = 1; l <= 7; l++)
          for (let t = 0; t <= 13; t++) {
            const bid = l + strain,
              category = Math.floor(k / 2),
              extra = t - l - 6;
            const expected =
              extra < 0
                ? -down[3 * v + j][-1 - extra]
                : made[3 * v + category][j][l - 1] +
                  extra *
                    [
                      category ? 30 : 20,
                      100,
                      200,
                      category ? 30 : 20,
                      200,
                      400,
                    ][3 * v + j];
            expect(
              score({ bid, m, d: 2 }, v, t).ns,
              bid + " " + m + " " + v + " " + t,
            ).toBe(expected);
            expect(score({ bid, m, d: 1 }, v * 2, t).ns).toBe(-expected);
            count++;
          }
  expect(count).toBe(2940);
});
