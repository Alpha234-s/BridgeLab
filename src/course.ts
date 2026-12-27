export function firstLesson() {
  const hands = [
    ["♠2", "♣A", "♦A"],
    ["♠J", "♠6", "♠7"],
    ["♠Q", "♠5", "♥A"],
    ["♠8", "♠9", "♠T"],
  ];
  const rest = deck.filter((c) => !hands.flat().includes(c));
  // 逐墩构造同花的四张，前五墩南赢，随后五墩西赢。
  const actions = ["3NT", "P", "P", "P"];
  let lead = 3;
  for (let i = 0; i < 10; i++) {
    const cards =
      i < 9
        ? deck
            .filter((c) => c[0] === "♣♦♥"[Math.floor(i / 3)])
            .slice((i % 3) * 4, (i % 3) * 4 + 4)
        : rest.filter((c) => c[0] === "♠").slice(0, 4);
    const p = i < 5 ? 2 : 3;
    for (let j = 0; j < 4; j++) {
      const x = (lead + j) % 4,
        c = x === p ? cards.pop()! : cards.shift()!;
      actions.push(c);
      hands[x].push(c);
    }
    lead = p;
  }
  const extra = deck.filter((c) => !hands.flat().includes(c));

  if (extra.length) throw Error("发牌未闭合");
  return replay({ ...board(3), hands }, [...actions, "♠8", "♠2", "♠J"]).at(-1)!;
}

import {
  board,
  deck,
  replay,
  seats,
  label,
  step,
  winner,
  deal,
  random,
  partner,
  next,
  start,
  score,
  vulText,
  suits,
  names,
  target,
  type State,
  type Contract,
  visible,
  legal,
} from "./rules.ts";
import { advise, values } from "./bot.ts";
import { game, historyOf, role, type Game } from "./model.ts";

export const chapters = [
  ["座位、搭档与牌张", "座位", "搭档", "花色", "大小"],
  ["赢墩与领出", "领出", "跟牌", "赢墩", "下墩首引"],
  ["缺门与垫牌", "缺门", "垫牌"],
  ["将牌", "认将", "将吃", "超将吃", "保留将牌"],
  ["首攻与分工", "首攻", "庄家", "明手", "防守"],
  ["读懂定约", "定约", "目标墩数", "无将"],
  ["评估手牌", "大牌点", "牌型", "配合"],
  ["开叫和应叫", "开叫", "自然应叫", "高花加叫"],
  ["继续竞叫", "再叫", "争叫", "技术性加倍", "再加倍"],
  ["常用约定叫", "斯台曼", "高花转移", "接受转移"],
  ["复式计分", "局况", "成局", "满贯", "超墩", "宕墩"],
  ["完整对局", "做庄", "防守实战"],
];
export const topics = ["赢下这一墩", ...chapters.flatMap((x) => x.slice(1))];
export const at = (name: string) => topics.indexOf(name);
export const bidding = chapters.slice(7, 10).flatMap((x) => x.slice(1));
export type Task = {
  s: State;
  title: string;
  tip: string;
  answer: string;
  options?: string[];
  kind: "play" | "bid" | "seat" | "choice";
  tail?: string[];
  accept?: string[];
};
function cardTask(name: string, i: number): Task {
  if (name === "赢下这一墩" && !i)
    return {
      s: firstLesson(),
      title: name,
      tip: "西家先出 ♠8，北跟 ♠2，东跟 ♠J。你坐南，有黑桃必须跟。J 比 5 大，Q 又比 J 大。",
      kind: "play",
      answer: "♠Q",
    };
  const voided =
    (name === "赢下这一墩" && i === 2) ||
    (name === "缺门" && i % 3 !== 1) ||
    ["垫牌", "将吃", "超将吃", "保留将牌"].includes(name);
  const hasTrump = ["将吃", "超将吃", "保留将牌"].includes(name);
  const lead = suits[(i + 1) % 4],
    t = suits[(i + 2) % 4],
    off = suits[(i + 3) % 4];
  const short = name === "赢下这一墩" && i % 2 === 1;
  const tiny = "234"[i % 3],
    high = "KQA"[i % 3];
  const south = voided
    ? [t + tiny, t + high, off + "6"]
    : [lead + tiny, lead + high, off + "A"];
  const east = name === "超将吃" ? t + "J" : lead + "T";
  const line = short ? [lead + "7", east] : [lead + "8", lead + "7", east];
  const tail = short ? [lead + "9"] : [];
  const hands = [
    [line.at(-2)!],
    [east],
    south.slice(),
    [short ? tail[0] : line[0]],
  ];
  const used = new Set(hands.flat());
  for (const [p, h] of hands.entries()) {
    for (const c of deck.slice((i % 4) * 4)) {
      if (h.length === 3) break;
      if (!used.has(c) && !(p === 1 && name === "超将吃" && c[0] === lead)) {
        h.push(c);
        used.add(c);
      }
    }
  }
  let s: State = {
    ...start({ ...board(3 + 4 * i), hands }),
    wins: [5, 5],
    calls: ["2" + (hasTrump ? t : "NT"), "P", "P", "P"],
    phase: "play",
    turn: short ? 0 : 3,
    contract: { bid: "2" + (hasTrump ? t : "NT"), d: 2, m: 1 },
  };
  for (const a of line) s = step(s, a);
  const play = (
    title: string,
    tip: string,
    answer: string,
    accept?: string[],
  ): Task => ({ s, title, tip, answer, kind: "play", tail, accept });
  if (name === "跟牌")
    return play(
      "跟出一张合法的牌",
      "有领出花色就必须跟，不要求盖大。",
      south[0],
      legal(s),
    );
  if (name === "缺门")
    return play(
      "能垫牌就垫牌，否则跟最小牌",
      "没有领出花色时才可以垫其他花色。还有领出花色必须跟。",
      voided ? south[2] : south[0],
      voided ? legal(s) : [south[0]],
    );
  if (name === "将吃")
    return play(
      "用最小的将牌赢墩",
      "定约的花色是将牌。缺门时，即使最小的将也能赢非将牌。",
      south[0],
    );
  if (name === "超将吃")
    return play("盖过东家的将牌", "同墩有多张将牌，只比较将牌大小。", south[1]);
  if (name === "保留将牌")
    return play("这次不要将吃", "缺门时可以垫副牌，留将牌给以后用。", south[2]);
  if (voided)
    return play(
      "没有领出花色，垫掉 6",
      "缺门时可以垫任何牌。无将时垫牌不能赢墩。",
      south[2],
    );
  return play(
    short ? "第三家出牌，试着赢墩" : "赢下这一墩",
    "有领出花色就要跟。无将时只有领出花色中最大的一张能赢墩。",
    south[1],
  );
}
export function finishTrick(task: Task, a: string) {
  let s = step(task.s, a);
  for (const c of task.tail ?? []) s = step(s, c);
  return s;
}
function question(
  s: State,
  title: string,
  tip: string,
  answer: string,
  options: string[],
  i: number,
): Task {
  const alternatives = [...new Set(options.filter((x) => x !== answer))];
  const rotate = (a: string[], n: number) => [...a.slice(n), ...a.slice(0, n)];
  const picks = [
    answer,
    ...rotate(alternatives, i % alternatives.length).slice(0, 3),
  ];
  return {
    s,
    title,
    tip,
    answer,
    options: rotate(
      picks,
      (i * 3 + s.n + s.hands[2].join("").charCodeAt(1)) % picks.length,
    ),
    kind: "choice",
  };
}
function auction(name: string, i: number): Task {
  const prefix: Record<string, string[]> = {
    开叫: [],
    自然应叫: ["1♦", "P"],
    高花加叫: ["1♥", "P"],
    再叫: ["1♣", "P", "1♥", "P"],
    争叫: ["1♦"],
    技术性加倍: ["1♠"],
    再加倍: ["1♠", "X"],
    斯台曼: ["1NT", "P"],
    高花转移: ["1NT", "P"],
    接受转移: ["1NT", "P", i % 2 ? "2♦" : "2♥", "P"],
  };
  const calls = prefix[name];
  const n = ((6 - calls.length) % 4) + 1 + 4 * i;
  const rng = random(347 * at(name) + i * 7919);
  for (let j = 0; j < 10000; j++) {
    const s = replay(deal(n, rng), calls).at(-1)!;
    const v = values(s.hands[2]);
    if (name === "再叫" && (v.points < 12 || advise(start(s)).a !== "1♣"))
      continue;
    if (name === "接受转移" && advise(start(s)).a !== "1NT") continue;
    const a = advise(visible(s, 2));
    if (!a.key) continue;
    if (
      name === "开叫"
        ? i % 3 === 0
          ? a.a !== "1NT"
          : a.a === "P"
        : name === "接受转移"
          ? a.key !== "高花转移"
          : a.key !== name
    )
      continue;
    return {
      s,
      title: name + " · 南家怎么叫？",
      tip: v.points + " 点，牌型 " + v.shape + "。" + a.why,
      answer: a.a,
      kind: "bid",
    };
  }
  throw Error("找不到适用牌例 " + name);
}
export function taskFor(name: string, i: number): Task {
  if (
    [
      "赢下这一墩",
      "跟牌",
      "赢墩",
      "缺门",
      "垫牌",
      "将吃",
      "超将吃",
      "保留将牌",
    ].includes(name)
  )
    return cardTask(name, i);
  if (bidding.includes(name)) return auction(name, i);
  const n = 1 + i + at(name),
    d = (i + at(name)) % 4;
  const hand = deal(n, random(n * 607 + at(name)));
  const s = start(hand),
    south = s.hands[2],
    v = values(south);
  const seat = (state: State, title: string, tip: string, p: number): Task => ({
    s: state,
    title,
    tip,
    answer: seats[p],
    kind: "seat",
  });
  const q = (
    title: string,
    tip: string,
    a: string,
    opts: string[],
    state = s,
  ) => question(state, title, tip, a, opts, i);
  const num = (title: string, tip: string, x: number, state = s) =>
    q(title, tip, String(x), [x + 1, x - 1, x + 2].map(String), state);
  if (name === "座位")
    return seat(
      s,
      seats[d] + "的顺时针下家是谁？",
      "顺时针依次为北、东、南、西，再回到北。",
      next(d),
    );
  if (name === "搭档")
    return seat(
      s,
      "点出" + seats[d] + "家的搭档",
      "隔桌相对的两家是搭档，南北一对，东西一对。",
      partner(d),
    );
  if (name === "花色")
    return q(
      label(south[i % 13]) + " 是什么花色？",
      "♠ 黑桃，♥ 红心，♦ 方块，♣ 梅花。",
      names[suits.indexOf(south[i % 13][0])],
      names,
    );
  if (name === "大小" || name === "领出") {
    const group = south.filter(
      (c) => c[0] === suits[v.lengths.indexOf(Math.max(...v.lengths))],
    );
    const lead = replay(deal(2 + 4 * i, random(n * 607 + at(name))), [
      "1NT",
      "P",
      "P",
      "P",
    ]).at(-1)!;
    if (name === "领出")
      return {
        s: lead,
        title: "南家首攻，领出" + group[0][0] + "中最小的牌",
        tip: "每墩第一张称为领出，可以从自己手里任选。这里练习出长套的小牌。",
        kind: "play",
        answer: group.at(-1)!,
      };
    return q(
      "哪一张最大？",
      "同一花色从大到小是 A K Q J 10 9 8 7 6 5 4 3 2。",
      label(group[0]),
      group.map(label),
    );
  }
  if (name === "下墩首引") {
    const base = replay(hand, ["1NT", "P", "P", "P"]).at(-1)!;
    let end = base;
    for (let j = 0; j < 4; j++) end = step(end, legal(end)[0]);
    return seat(
      end,
      "上墩无将，首张为 " + label(end.plays[0].c) + "。点出下一位领出者",
      "无将时，领出花色中最大牌赢墩。赢家领出下一墩。首张为 " +
        label(end.plays[0].c) +
        "。",
      winner(end.plays, "NT").p,
    );
  }
  if (name === "大牌点")
    return num(
      "南家有几点？",
      "A、K、Q、J 分别是 4、3、2、1 点，其他为 0。",
      v.points,
    );
  if (name === "牌型")
    return q(
      "按张数从多到少，南家是什么牌型？",
      "四个花色分别有 " + v.lengths.join("、") + " 张。从长到短排列。",
      v.shape,
      ["4333", "4432", "5332", "5422", "6322", "5431"],
    );
  if (name === "配合")
    return num(
      "北家有 5 张" + names[d] + "，两手合计几张？",
      "同一花色合计 8 张或更多，通常有将牌配合。",
      5 + v.lengths[d],
    );
  const bid =
    1 + (i % 7) + (name === "认将" ? suits[d] : i % 3 === 0 ? "NT" : suits[d]);
  const state = replay(hand, [bid, "P", "P", "P"]).at(-1)!;
  if (name === "认将")
    return q(
      bid + " 的将牌是哪门？",
      "定约数字后的花色就是将牌。",
      names[d],
      names,
      state,
    );
  if (name === "首攻")
    return seat(
      state,
      seats[s.dealer] + "家做庄，谁要打出第一张牌？",
      "首攻是庄家左手方的职责，沿顺时针数一家。",
      next(s.dealer),
    );
  if (name === "庄家") {
    const last = replay(hand, ["1♥", "P", "3♥", "P", "P", "P"]).at(-1)!;
    return seat(
      last,
      "谁负责控制定约方两手牌？",
      "定约方最先叫出最终名目的牌手是庄家。发牌人先叫 1♥，同伴加到 3♥。",
      s.dealer,
    );
  }
  if (name === "明手")
    return seat(
      step(state, legal(state)[0]),
      seats[s.dealer] + "家做庄，谁要摊开牌，由庄家指挥？",
      "庄家的搭档是明手，首攻前不能亮牌。",
      partner(s.dealer),
    );
  if (name === "防守")
    return seat(
      state,
      seats[s.dealer] + "家做庄，除了首攻者，另一位防家是谁？",
      "庄家的两位对手是防家，各自只控制自己。",
      partner(state.turn),
    );
  if (name === "定约") {
    const auction = replay(hand, [
      "1♣",
      "P",
      "2" + suits[d],
      "P",
      "3NT",
      i % 2 ? "X" : "P",
      "P",
      "P",
      ...(i % 2 ? ["P"] : []),
    ]).at(-1)!;
    return q(
      "最终定约是什么？",
      "最后的实质叫品决定阶数和名目，后续加倍也要标出。",
      i % 2 ? "3NT X" : "3NT",
      ["1♣", "2" + suits[d], "3NT", "3NT X"],
      auction,
    );
  }
  if (name === "目标墩数")
    return num(
      bid + " 需要赢几墩？",
      "目标是基础 6 墩加叫牌阶数。",
      target(bid),
      state,
    );
  if (name === "无将")
    return q(
      "无将，领出 " + suits[d] + "，哪张能赢？",
      "NT 表示无将。别的花色再大也不能盖过领出花色。",
      suits[d] + "K",
      [suits[d] + "7", suits[next(d)] + "A", suits[partner(d)] + "Q"],
    );
  if (name === "局况")
    return q(
      "第 " + n + " 副的局况？",
      "局况影响成局奖与宕墩罚分。查看牌桌上方的局况。",
      vulText[s.vul],
      vulText,
    );
  const b = (
    {
      成局: ["2♥", "4♠", "3NT", "4♦", "5♣"],
      满贯: ["6NT", "7♠", "6♥", "7♦"],
      超墩: ["3NT", "2♥", "3♣", "2♦"],
      宕墩: ["4♠", "3NT", "5♣", "4♥"],
    } as Record<string, string[]>
  )[name];
  const c: Contract = {
    d: s.dealer,
    bid: b[i % b.length],
    m: name === "宕墩" && i % 2 ? 2 : 1,
  };
  const count =
    target(c.bid) +
    (name === "超墩" ? 1 + (i % 2) : name === "宕墩" ? -(1 + (i % 3)) : 0);
  const rec = score(c, s.vul, count);
  const example = replay(hand, [
    c.bid,
    ...(c.m === 2 ? ["X"] : []),
    "P",
    "P",
    "P",
  ]).at(-1)!;
  if (name === "成局")
    return q(
      "正成获得哪一种奖？",
      "墩分满 100 成局。低花每阶 20，高花 30，无将首阶 40、之后 30。",
      "成局奖" in rec.items ? "成局奖" : "部分定约奖",
      ["成局奖", "部分定约奖"],
      example,
    );
  const tip =
    name === "满贯"
      ? "六阶小满贯另奖无局 500、有局 750，七阶大满贯翻倍。"
      : name === "超墩"
        ? "未加倍超墩每墩低花 20，高花或无将 30。别忘了部分定约奖 50 或成局奖 300 / 500。"
        : "未加倍每宕一墩无局罚 50、有局罚 100。加倍后无局依次罚 100、200、200、以后各 300，有局首墩 200、以后各 300。";
  return q(
    "庄家赢 " + count + " 墩，庄家方总分？",
    tip +
      " " +
      Object.entries(rec.items)
        .map(([k, v]) => k + " " + v)
        .join("，") +
      "。",
    String(rec.points),
    [rec.points + 50, rec.points - 100, rec.points + 200].map(String),
    example,
  );
}
export function exam(n: number) {
  const g = game("考核", n, n);
  const auctions: Record<number, string[]> = {
    4: ["P", "1♣", "P", "1♥", "P", "4♥", "P", "P", "P"],
    3: ["P", "1♣", "P", "1♥", "P", "1NT", "P", "P", "P"],
    5: ["P", "P", "1♣", "P", "1♠", "P", "2♣", "P", "P", "P"],
    7: ["P", "P", "P", "2NT", "P", "3NT", "P", "P", "P"],
  };
  g.actions = auctions[n];
  return g;
}
export function graduates(games: Game[]) {
  const valid = games
    .filter((g) => g.done && ["标准", "考核"].includes(g.mode))
    .map((g) => ({ g, role: role(historyOf(g).at(-1)!) }))
    .filter((x) => ["庄家", "防守"].includes(x.role));
  return valid.filter(
    (x, i) =>
      valid.findIndex((y) =>
        y.g.mode !== "考核"
          ? y.g.id === x.g.id
          : y.g.mode === x.g.mode && y.g.initial.n === x.g.initial.n,
      ) === i,
  );
}
