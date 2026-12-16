export const seats = ["北", "东", "南", "西"],
  suits = ["♣", "♦", "♥", "♠"],
  strains = [...suits, "NT"];
export const names = ["梅花", "方块", "红心", "黑桃"];
export const ranks = "23456789TJQKA";
export const deck = suits.flatMap((s) => [...ranks].map((r) => s + r));
export const bids = Array.from(
  { length: 35 },
  (_, i) => 1 + Math.floor(i / 5) + strains[i % 5],
);
export const label = (x: string) =>
  ({ P: "不叫", X: "加倍", XX: "再加倍" })[x] ??
  (x.length === 2 && x[1] === "T" && suits.includes(x[0]) ? x[0] + "10" : x);
export const rank = (c: string) => ranks.indexOf(c[1]);
export const partner = (p: number) => (p + 2) % 4;
export const next = (p: number) => (p + 1) % 4;
export const side = (p: number) => p % 2;
export const vulText = ["双方无局", "南北有局", "东西有局", "双方有局"];
export const vulnerable = (v: number, p: number) => Boolean(v & (1 << side(p)));
export function board(n: number) {
  const i = (n - 1) % 16;
  return { n, dealer: i % 4, vul: (i + Math.floor(i / 4)) % 4 };
}
export type Deal = ReturnType<typeof board> & { hands: string[][] };
export type Contract = { bid: string; d: number; m: 1 | 2 | 4 };
export type Play = { p: number; c: string };
export type State = Deal & {
  turn: number;
  phase: "bid" | "play" | "done";
  calls: string[];
  contract?: Contract;
  plays: Play[];
  trick: Play[];
  wins: number[];
};
export function random(seed: number) {
  return () => {
    let a = (seed += 0x6d2b79f5);
    a = Math.imul(a ^ (a >>> 15), a | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };
}
export function deal(n: number, rng = Math.random): Deal {
  const pack = deck.slice();
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pack[i], pack[j]] = [pack[j], pack[i]];
  }
  return {
    ...board(n),
    hands: seats.map((_, i) =>
      pack
        .slice(i * 13, i * 13 + 13)
        .sort((a, b) => deck.indexOf(b) - deck.indexOf(a)),
    ),
  };
}
export function start(d: Deal): State {
  return {
    ...d,
    turn: d.dealer,
    phase: "bid",
    calls: [],
    plays: [],
    trick: [],
    wins: [0, 0],
  };
}
export const target = (b: string) => Number(b[0]) + 6;
export const trump = (c: Contract) => c.bid.slice(1);
export const contractName = (c: Contract) =>
  c.bid + (c.m === 1 ? "" : c.m === 2 ? " X" : " XX");
export function winner(trick: Play[], t: string) {
  return trick.reduce((a, b) =>
    b.c[0] === a.c[0] ? (rank(b.c) > rank(a.c) ? b : a) : b.c[0] === t ? b : a,
  );
}
export function controller(s: State) {
  return s.contract && s.turn === partner(s.contract.d) ? s.contract.d : s.turn;
}
export function visible(s: State, viewer: number) {
  const dummy = s.contract && s.plays.length ? partner(s.contract.d) : -1;
  return {
    ...s,
    hands: s.hands.map((h, p) => (p === viewer || p === dummy ? h : [])),
  };
}
export function legal(s: State): string[] {
  if (s.phase === "done") return [];
  if (s.phase === "play") {
    const h = s.hands[s.turn];
    if (!s.trick.length) return h;
    const follow = h.filter((c) => c[0] === s.trick[0].c[0]);
    return follow.length ? follow : h;
  }
  const last = s.calls.findLastIndex((x) => x !== "P");
  const a = ["P"];
  if (last >= 0 && side(s.dealer + last) !== side(s.turn)) {
    if (s.calls[last] === "X") a.push("XX");
    else if (s.calls[last] !== "XX") a.push("X");
  }
  return a.concat(
    bids.slice(
      bids.indexOf(s.calls.findLast((x) => bids.includes(x)) ?? "") + 1,
    ),
  );
}
export function reason(s: State, a: string) {
  if (legal(s).includes(a)) return "";
  if (s.phase === "done") return "本副已结束。";
  if (s.phase === "play") {
    if (!s.hands[s.turn].includes(a)) return "请从当前行动方的手牌中出牌。";
    const suit = s.trick[0].c[0],
      name = names[suits.indexOf(suit)];
    return (
      "手里还有" +
      name +
      "，必须跟" +
      name +
      "。可出 " +
      legal(s).map(label).join("、")
    );
  }
  return (
    (a === "X"
      ? "只能加倍对手最后的实质叫牌。"
      : a === "XX"
        ? "只能对对手的加倍再加倍。"
        : "必须超过上一实质叫品。") +
    "可选 " +
    legal(s).slice(0, 5).map(label).join("、")
  );
}
export function step(s: State, a: string, p = s.turn): State {
  if (p !== s.turn) throw Error("未轮到该座位");
  const error = reason(s, a);
  if (error) throw Error(error);
  if (s.phase === "bid") {
    const calls = [...s.calls, a];
    const out = { ...s, calls, turn: next(p) };
    if (calls.length < 4 || calls.slice(-3).some((x) => x !== "P")) return out;
    const last = calls.findLastIndex((x) => bids.includes(x));
    if (last < 0) return { ...out, phase: "done" };
    const bid = calls[last];
    const first = calls.findIndex(
      (x, i) => side(i) === side(last) && x.slice(1) === bid.slice(1),
    );
    const d = (s.dealer + first) % 4;
    const end = calls.at(-4);
    return {
      ...out,
      phase: "play",
      contract: { bid, d, m: end === "XX" ? 4 : end === "X" ? 2 : 1 },
      turn: next(d),
    };
  }
  const hands = s.hands.slice();
  hands[p] = hands[p].filter((c) => c !== a);
  const play = { c: a, p },
    trick = [...s.trick, play],
    plays = [...s.plays, play];
  if (trick.length < 4) return { ...s, hands, plays, trick, turn: next(p) };
  const turn = winner(trick, trump(s.contract!)).p;
  const wins = s.wins.slice();
  wins[side(turn)]++;
  return {
    ...s,
    hands,
    plays,
    trick: [],
    wins,
    turn,
    phase: wins[0] + wins[1] === 13 ? "done" : "play",
  };
}
export function replay(d: Deal, actions: string[]) {
  const states = [start(d)];
  for (const a of actions) states.push(step(states.at(-1)!, a));
  return states;
}
export function score(c: Contract | undefined, v: number, taken: number) {
  const items: Record<string, number> = {};
  if (!c) return { items, points: 0, ns: 0, delta: 0 };
  const { bid, m, d } = c,
    high = vulnerable(v, d),
    delta = taken - target(bid);
  const level = Number(bid[0]),
    unit = "♣♦".includes(bid[1]) ? 20 : 30;
  if (delta < 0) {
    const n = -delta;
    const doubled = high
      ? 300 * n - 100
      : 200 * n - 100 + 100 * Math.max(n - 3, 0);
    items.宕墩罚分 = m === 1 ? -n * (high ? 100 : 50) : (-doubled * m) / 2;
  } else {
    const base = (unit * level + (bid[1] === "N" ? 10 : 0)) * m;
    items.定约墩分 = base;
    if (base >= 100) items.成局奖 = high ? 500 : 300;
    else items.部分定约奖 = 50;
    if (m > 1) items[m === 2 ? "加倍奖" : "再加倍奖"] = 25 * m;
    if (level >= 6)
      items[level === 6 ? "小满贯奖" : "大满贯奖"] =
        (level - 5) * (high ? 750 : 500);
    if (delta) items.超墩分 = delta * (m === 1 ? unit : m * (high ? 100 : 50));
  }
  const points = Object.values(items).reduce((a, b) => a + b, 0);
  return { items, points, ns: side(d) ? -points : points, delta };
}
export const result = (s: State) =>
  score(s.contract, s.vul, s.wins[side(s.contract?.d ?? 0)]);
