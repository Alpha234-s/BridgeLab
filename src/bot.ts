import card from "./system.json" with { type: "json" };
import {
  bids,
  suits,
  rank,
  winner,
  trump,
  side,
  legal,
  label,
  type State,
} from "./rules.ts";
export { card };
type Topic = keyof typeof card.rules;
export function values(hand: string[]) {
  const lengths = suits.map((x) => hand.filter((c) => c[0] === x).length);
  const points = hand.reduce(
    (sum, c) => sum + (card.points[c[1] as keyof typeof card.points] ?? 0),
    0,
  );
  const shape = lengths
    .slice()
    .sort((a, b) => b - a)
    .join("");
  return { points, lengths, shape, balanced: card.balanced.includes(shape) };
}
export function advise(s: State) {
  const { points: h, lengths: l, balanced } = values(s.hands[s.turn]);
  const major = l[3] >= l[2] ? 3 : 2;
  const long = [3, 2, 1, 0].sort((a, b) => l[b] - l[a]);
  const ok = legal(s);
  const low = (i: number) => ok.find((x) => x.slice(1) === suits[i])!;
  const call = (a: string, key?: Topic) => ({
    a: ok.includes(a) ? a : "P",
    key,
    why: key
      ? card.rules[key]
      : "体系未覆盖。保守选择不叫，也可以根据牌力和局况继续竞争。",
  });
  const i = s.calls.findIndex((x) => bids.includes(x));
  if (i === -1) {
    if (h < card.open) return call("P", "开叫");
    if (h >= 22) return call("2♣", "强牌");
    if (balanced && h >= 20) return call("2NT", "强牌");
    if (balanced && h >= card.nt[0] && h <= card.nt[1])
      return call("1NT", "开叫");
    const minor = Number(l[1] > l[0] || (l[1] === l[0] && l[1] >= 4));
    return call(
      "1" + suits[l[major] >= card.major ? major : minor],
      "自然开叫",
    );
  }
  const seq = s.calls.slice(i),
    [open, r, response, over, rebid, last, invite, after] = seq;
  const suit = suits.indexOf(open[1]);
  if (seq.length === 1 && open[0] === "1" && suit >= 0) {
    if (h >= 12 && l[suit] <= 2 && l.every((n, k) => k === suit || n >= 3))
      return call("X", "技术性加倍");
    const j = long.find((x) => x !== suit && l[x] >= 5);
    if (h >= 10 && h <= 17 && j !== undefined) return call(low(j), "争叫");
  }
  if (seq.length === 2 && r === "X" && open[0] === "1" && suit >= 0 && h >= 10)
    return call("XX", "再加倍");
  if (
    seq.length === 3 &&
    r === "X" &&
    response === "P" &&
    open[0] === "1" &&
    suit >= 0
  )
    return call(low(long.find((x) => x !== suit)!), "技术性加倍");
  if (seq.some((x, j) => j % 2 && x !== "P")) return call("P");
  if (seq.length === 2) {
    if (open === "2♣") return call("2♦", "强牌");
    if (open === "2NT") return call(h >= 4 ? "3NT" : "P", "无将应叫");
    if (open === "1NT") {
      if (l[major] >= 5) return call(major === 3 ? "2♥" : "2♦", "高花转移");
      if (l[major] === 4 && h >= 8) return call("2♣", "斯台曼");
      return call(h >= 10 ? "3NT" : h >= 8 ? "2NT" : "P", "无将应叫");
    }
    if (open[0] !== "1") return call("P");
    if (h < 6) return call("P", "自然应叫");
    if (suit >= 2 && l[suit] >= 3)
      return call((h >= 13 ? 4 : h >= 10 ? 3 : 2) + suits[suit], "高花加叫");
    const m = (l[2] === 4 && l[3] === 4 ? [2, 3] : [major, 5 - major]).find(
      (j) => l[j] >= 4 && ok.includes("1" + suits[j]),
    );
    if (m !== undefined) return call("1" + suits[m], "自然应叫");
    const j = long.find((x) => x !== suit && l[x] >= 5);
    if (j !== undefined && h >= 10) return call("2" + suits[j], "自然应叫");
    return call(h >= 13 ? "3NT" : h >= 10 ? "2NT" : "1NT", "自然应叫");
  }
  if (seq.length === 4 && over === "P") {
    if (open === "1NT") {
      if (response === "2♦" || response === "2♥")
        return call(response === "2♦" ? "2♥" : "2♠", "高花转移");
      if (response === "2♣")
        return call(l[2] >= 4 ? "2♥" : l[3] >= 4 ? "2♠" : "2♦", "斯台曼");
      if (response === "2NT") return call(h === 17 ? "3NT" : "P", "约定后续");
    }
    if (open === "2♣" && response === "2♦")
      return call(balanced ? "2NT" : low(long[0]), "强牌");
    if (open[0] === "1" && suit >= 0 && bids.includes(response)) {
      const j = suits.indexOf(response[1]);
      if (suit === j && j >= 2 && +response[0] <= 3)
        return call(
          h >= 18 || (response[0] === "3" && h >= 15)
            ? "4" + suits[j]
            : h >= 16 && response[0] === "2"
              ? "3" + suits[j]
              : "P",
          "再叫",
        );
      if (j !== suit && j >= 0 && +response[0] <= 2) {
        if (j >= 2 && l[j] >= 4)
          return call(
            (h >= 18 || response[0] === "2" ? 4 : h >= 16 ? 3 : 2) + suits[j],
            "再叫",
          );
        if (l[suit] >= 6) return call(low(suit), "再叫");
        return call(
          h >= 18
            ? response[0] === "1"
              ? "2NT"
              : "3NT"
            : ok.find((x) => x.endsWith("NT"))!,
          "再叫",
        );
      }
      if (
        j === -1 &&
        +response[0] <= 2 &&
        h + (response === "1NT" ? 6 : 10) >= 25
      )
        return call("3NT", "再叫");
    }
  }
  if (
    open === "1NT" &&
    last === "P" &&
    ["2♣", "2♦", "2♥"].includes(response) &&
    (response === "2♣"
      ? ["2♦", "2♥", "2♠"].includes(rebid)
      : response === "2♦"
        ? rebid === "2♥"
        : rebid === "2♠")
  ) {
    if (seq.length === 6) {
      const j = suits.indexOf(rebid[1]);
      const fit = j >= 2 && l[j] >= (response === "2♣" ? 4 : 6);
      return call(
        h < 8
          ? "P"
          : fit
            ? (h >= 10 ? 4 : 3) + suits[j]
            : h >= 10
              ? "3NT"
              : "2NT",
        "约定后续",
      );
    }
    if (
      seq.length === 8 &&
      after === "P" &&
      ["2NT", "3♥", "3♠"].includes(invite)
    )
      return call(
        h === 17 ? (invite === "2NT" ? "3NT" : "4" + invite[1]) : "P",
        "约定后续",
      );
  }
  return call("P");
}
export function decide(s: State) {
  if (s.phase === "bid") return advise(s);
  const choices = legal(s)
    .slice()
    .sort((a, b) => rank(a) - rank(b));
  const t = trump(s.contract!),
    mine = side(s.turn),
    declaring = mine === side(s.contract!.d);
  const pick = (a: string, why: string) => ({ a, why });
  if (!s.trick.length) {
    const groups = suits
      .map((x) => choices.filter((a) => a[0] === x).reverse())
      .sort((a, b) => b.length - a.length);
    const trumps = groups.find((g) => g[0]?.[0] === t);
    if (declaring && trumps && rank(trumps[0]) === 12 && trumps.length > 1)
      return pick(
        trumps[0],
        "先用将牌 A 吊将，降低对手将吃的机会，也会消耗己方将牌。",
      );
    const g = groups.find((g) => g.length && g[0][0] !== t) ?? groups[0];
    if (g.length >= 2 && rank(g[0]) >= 9 && rank(g[0]) - rank(g[1]) === 1)
      return pick(g[0], "长套有相连大牌，先出较大的一张。");
    if (declaring)
      return pick(
        rank(g[0]) === 12 ? g[0] : g.at(-1)!,
        "从长套建立赢墩，留意对方缺门将吃。",
      );
    return pick(
      g[Math.min(3, g.length - 1)],
      "从较长的非将牌花色进攻，尝试建立长套。",
    );
  }
  const cheap = choices.find((x) => x[0] !== t) ?? choices[0];
  if (side(winner(s.trick, t).p) === mine)
    return pick(cheap, "搭档这手暂时领先，可保留大牌，但后手仍可能盖过。");
  const wins = choices.filter(
    (c) => winner([...s.trick, { p: s.turn, c }], t).p === s.turn,
  );
  if (!wins.length)
    return pick(cheap, "目前无法盖过领先牌，尽量保留大牌和将牌。");
  if (s.trick.length === 2 && !declaring)
    return pick(wins.at(-1)!, "第三家尽量出大牌压住末家，代价是提前用掉大牌。");
  return pick(wins[0], "用能领先的最小牌，保留更大的牌。仍需考虑后续进手。");
}
export function adviceText(s: State) {
  const hint = decide(s);
  return "可选 " + label(hint.a) + "。" + hint.why;
}
