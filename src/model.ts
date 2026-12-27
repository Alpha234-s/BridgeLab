import {
  type Deal,
  type State,
  deal,
  controller,
  replay,
  random,
} from "./rules.ts";
import { card } from "./bot.ts";
export type Game = {
  id: string;
  initial: Deal;
  actions: string[];
  mode: "练习" | "标准" | "考核" | "分支";
  origin?: string;
  fork?: number;
  version: number;
  system: string;
  rules: string;
  time: number;
  done: boolean;
  paused?: boolean;
};
export function game(mode: Game["mode"], n: number, seed?: number): Game {
  return {
    id: crypto.randomUUID(),
    initial: deal(n, seed === undefined ? Math.random : random(seed)),
    actions: [],
    mode,
    version: 0,
    time: Date.now(),
    system: card.version,
    rules: "CN2018-1",
    done: false,
  };
}
export const historyOf = (g: Game) => replay(g.initial, g.actions);
export const human = (s: State) => s.phase !== "done" && controller(s) === 2;
export const role = (s: State) =>
  !s.contract
    ? s.phase === "done"
      ? "全不叫"
      : "竞叫"
    : s.contract.d === 2
      ? "庄家"
      : s.contract.d === 0
        ? "明手"
        : "防守";
export type Progress = {
  index: number;
  streak: number;
  miss: number;
  mastered: boolean;
  hinted?: boolean;
  feedback?: string;
  passed?: boolean;
  played?: string;
  errors: string[];
  remedy?: boolean;
  demo?: boolean;
};
export const fresh = (): Progress => ({
  index: 0,
  streak: 0,
  miss: 0,
  mastered: false,
  errors: [],
});
export type Book = {
  page: "home" | "learn" | "lesson" | "lobby" | "table" | "review";
  active: string;
  cursor: number;
  lesson: number;
  progress: Record<number, Progress>;
  quiz: boolean[];
};
export const empty: Book = {
  page: "home",
  active: "",
  cursor: 0,
  lesson: 0,
  progress: {},
  quiz: [],
};
export type Nav = (change: Partial<Book>, g?: Game) => void;
