import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Spade,
  HardDrive,
  Club,
} from "lucide-react";
import { backup, backupConflict, initialize, save } from "./store";
import {
  empty,
  game,
  historyOf,
  role,
  type Book,
  type Game,
  type Nav,
} from "./model";
import { Match, signed } from "./Game";
import { Learn } from "./Learn";
import { Stats } from "./Stats";
import { result } from "./rules";
import "./style.css";
function Home({ nav, book }: { nav: Nav; book: Book }) {
  return (
    <section className="home">
      <div className="art" aria-hidden="true">
        {["back", "♥", "♠", "♦", "back"].map((s, i) => (
          <div
            key={i}
            className={"ace a" + i + (s === "back" ? " back" : " red")}
          >
            <span>
              A<br />
              {s}
            </span>
            <strong>{s}</strong>
            <span>
              A<br />
              {s}
            </span>
          </div>
        ))}
      </div>
      <p className="kicker">BRIDGE LAB</p>
      <h1>从一墩开始</h1>
      <p className="intro">在牌桌上学桥牌，和搭档一起赢下定约。</p>
      <div className="gate">
        <button
          onClick={() =>
            nav({
              page: book.progress[0] ? "learn" : "lesson",
              lesson: book.progress[0] ? book.lesson : 0,
            })
          }
        >
          <BookOpen />
          <span>
            <strong>学习桥牌</strong>
            <small>逐步练习，掌握规则</small>
          </span>
          <ArrowRight />
        </button>
        <button onClick={() => nav({ page: "lobby" })}>
          <Club />
          <span>
            <strong>开始对战</strong>
            <small>单人对局，回看选择</small>
          </span>
          <ArrowRight />
        </button>
      </div>
    </section>
  );
}
function Lobby({ games, nav }: { games: Game[]; nav: Nav }) {
  function begin(mode: Game["mode"]) {
    const g = game(
      mode,
      games.filter((x) => x.mode === "标准" || x.mode === "练习").length + 1,
    );
    nav({ page: "table", active: g.id }, g);
  }
  return (
    <section className="directory">
      <h1>开始对战</h1>
      <p>你坐南家，北家是搭档。其余座位由本地基础机器人控制。</p>
      <div className="gate">
        {(["练习", "标准"] as const).map((m) => (
          <button key={m} onClick={() => begin(m)}>
            <span>
              <strong>{m}模式</strong>
              <small>
                {m === "练习" ? "含提示与悔牌" : "独立完成，计入统计"}
              </small>
            </span>
            <ArrowRight />
          </button>
        ))}
      </div>
      <Stats games={games} />
      <h2>续局与历史</h2>
      {!games.length && <p>暂无对局</p>}
      {games.map((g) => {
        const s = historyOf(g).at(-1)!;
        return (
          <button
            className="item"
            key={g.id}
            onClick={() =>
              nav({
                page: g.done ? "review" : "table",
                active: g.id,
                cursor: g.actions.length,
              })
            }
          >
            第 {s.n} 副 · {g.mode} · {role(s)}
            <span>
              {g.done ? signed(result(s).ns) + "　复盘" : "继续对局"} →
            </span>
          </button>
        );
      })}
    </section>
  );
}
function App({
  initial,
  records,
  failed,
  warning = "",
}: {
  initial: Book;
  records: Game[];
  failed: boolean;
  warning?: string;
}) {
  const [book, set] = useState(initial),
    [games, store] = useState(records),
    [error, fail] = useState(failed);
  const current = useRef(book);
  const [notice, notify] = useState(warning);
  const nav: Nav = (patch, g) => {
    if (current.current !== book) return;
    const updated = { ...book, ...patch };
    current.current = updated;
    set(updated);
    if (g) store((prev) => [g, ...prev.filter((x) => x.id !== g.id)]);
    save(updated, g)
      .then(() => {
        if (!failed && notice !== backupConflict) void backup(notify);
      })
      .catch(() => fail(true));
    if (updated.page !== book.page) window.scrollTo(0, 0);
  };
  const { page, active, cursor } = book,
    g = games.find((x) => x.id === active);
  const back =
    page === "lesson"
      ? "learn"
      : page === "table" && g?.mode === "考核"
        ? "learn"
        : page === "table" || page === "review"
          ? "lobby"
          : "home";
  return (
    <>
      <header>
        <button className="brand" onClick={() => nav({ page: "home" })}>
          <Spade fill="currentColor" />
          BridgeLab
        </button>
        {page === "home" ? (
          <small>
            <HardDrive size={15} />{" "}
            {notice || error ? "请检查存档" : "本机自动备份"}
          </small>
        ) : (
          <button className="return" onClick={() => nav({ page: back })}>
            <ArrowLeft size={16} />
            {back === "home" ? "首页" : back === "learn" ? "课程" : "对战大厅"}
          </button>
        )}
      </header>
      {notice && !error && <div role="alert">{notice}</div>}
      {error && (
        <div role="alert">
          本机保存失败。请检查浏览器存储权限或剩余空间，刷新可能丢失进度。
        </div>
      )}
      <main>
        {page === "home" ? (
          <Home book={book} nav={nav} />
        ) : page === "learn" || page === "lesson" ? (
          <Learn games={games} book={book} nav={nav} />
        ) : page === "lobby" || !g ? (
          <Lobby games={games} nav={nav} />
        ) : (
          <Match
            key={g.id + page}
            g={g}
            nav={nav}
            review={page === "review"}
            cursor={cursor}
          />
        )}
      </main>
    </>
  );
}
async function boot() {
  const root = createRoot(document.getElementById("root")!);
  try {
    const { book, games, warning } = await initialize();
    root.render(
      <App
        initial={book ?? empty}
        records={games.sort((a, b) => b.time - a.time)}
        failed={false}
        warning={warning}
      />,
    );
  } catch {
    root.render(<App initial={empty} records={[]} failed />);
  }
}
boot();
