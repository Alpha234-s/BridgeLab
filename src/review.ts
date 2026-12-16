import {
  type State,
  seats,
  label,
  legal,
  visible,
  result,
  trump,
  winner,
} from "./rules";
import { historyOf, human, role, type Game } from "./model";
import { advise, values, decide } from "./bot";
import { at } from "./course";
export function evidence(state: State, action: string) {
  const s = visible(state, 2);
  if (s.phase === "bid") {
    const { points, shape } = values(s.hands[2]),
      opt = advise(s);
    const lesson =
      opt.key === "约定后续"
        ? "高花转移"
        : opt.key && at(opt.key) > 0
          ? opt.key
          : "开叫";
    return {
      key: opt.key,
      match: opt.key ? action === opt.a : undefined,
      lesson,
      text:
        points +
        " 点 · " +
        shape +
        " 型。" +
        (opt.key
          ? (action === opt.a ? "符合" : "合法，偏离") +
            "搭档约定。约定叫品 " +
            label(opt.a) +
            "。"
          : "") +
        opt.why,
    };
  }
  const lead = s.trick[0];
  const can = legal(s);
  const voided = lead && can[0][0] !== lead.c[0];
  const info = lead
    ? "领出 " +
      label(lead.c) +
      "，暂时领先 " +
      label(winner(s.trick, trump(s.contract!)).c) +
      "。" +
      (voided ? "已缺门，可以垫牌。" : "有同花，必须跟牌。")
    : "你可以自由领出。";
  const alt = decide(s);
  const second = can.find((x) => x !== action);
  return {
    key: undefined,
    match: undefined,
    lesson: !lead
      ? s.plays.length
        ? "领出"
        : "首攻"
      : voided
        ? trump(s.contract!) === "NT"
          ? "垫牌"
          : "将吃"
        : "跟牌",
    text:
      seats[s.turn] +
      "手 · " +
      info +
      (second
        ? (alt.a === action
            ? "另一合法选择 " + label(second) + "。你选择的牌符合基础策略。"
            : "可考虑 " + label(alt.a) + "。") + alt.why
        : "只有这一张合法。"),
  };
}
export function analysis(g: Game, states: State[]) {
  const start = performance.now();
  const points = states.flatMap((s, i) =>
    human(s) && i < g.actions.length
      ? [{ i, action: g.actions[i], ...evidence(s, g.actions[i]) }]
      : [],
  );
  performance.measure("analysis", { start });
  return points;
}
export function summarize(games: Game[]) {
  const seen = new Set<string>();
  return games
    .filter((g) => {
      if (g.mode !== "标准" || !g.done || g.origin || seen.has(g.id))
        return false;
      seen.add(g.id);
      return true;
    })
    .sort((a, b) => b.time - a.time)
    .map((g) => {
      const states = historyOf(g),
        end = states.at(-1)!;
      const bids = states.flatMap((s, i) =>
        s.phase === "bid" && human(s) ? [evidence(s, g.actions[i])] : [],
      );
      return {
        g,
        vul: end.vul,
        role: role(end),
        made: result(end).delta >= 0,
        bids,
        ns: result(end).ns,
      };
    });
}
