import { useEffect, useMemo, useState } from "react";
import { type Game, type Nav, historyOf, human, role } from "./model";
import {
  type State,
  controller,
  visible,
  step,
  reason,
  label,
  seats,
  result,
  contractName,
  vulText,
  side,
  legal,
  target,
} from "./rules";
import { RulesGuide } from "./RulesGuide";
import { adviceText, advise, decide, values } from "./bot";
import { Table, BidBox, Calls, System } from "./Table";
import { analysis } from "./review";
import { at } from "./course";
export const signed = (n: number) => (n > 0 ? "+" + n : String(n));
export function Settlement({ s }: { s: State }) {
  const { contract: c } = s;
  if (!c)
    return (
      <>
        <h2>四家全不叫</h2>
        <p>没有定约，不打牌。双方均为 0 分。</p>
      </>
    );
  const { delta, points, ns, items } = result(s);
  return (
    <>
      <h2>
        {contractName(c)} ·{" "}
        {delta === 0
          ? "正成"
          : delta > 0
            ? "超 " + delta + " 墩"
            : "宕 " + -delta + " 墩"}
      </h2>
      <p>
        {seats[c.d]}家做庄 · {vulText[s.vul]} · 目标 {target(c.bid)} 墩 · 实得{" "}
        {s.wins[side(c.d)]} 墩
      </p>
      <p>
        <b>{ns > 0 ? "南北方赢" : "东西方赢"}</b>。
        {delta < 0
          ? "庄家方还差 " + -delta + " 墩，防守方得分。"
          : "庄家方" +
            (delta ? "多赢了 " + delta + " 墩" : "刚好达到目标") +
            "，完成定约。"}
      </p>
      {Object.entries(items).map(([k, v]) => (
        <div className="line" key={k}>
          {k}
          <b>{signed(v)}</b>
        </div>
      ))}
      <div className="line">
        庄家方 <b>{signed(points)}</b>
      </div>
      <div className="line">
        南北方 <b>{signed(ns)}</b>
      </div>
    </>
  );
}
export function Match({
  g,
  nav,
  review,
  cursor,
}: {
  g: Game;
  nav: Nav;
  review: boolean;
  cursor: number;
}) {
  const states = useMemo(() => historyOf(g), [g]);
  const end = states.length - 1,
    pos = review ? cursor : end,
    s = states[pos];
  const [full, reveal] = useState(false);
  const points = useMemo(
    () => (review ? analysis(g, states) : []),
    [review, g, states],
  );
  const point = points.find((x) => x.i === pos);
  const nextPoint = points.find((x) => x.i > pos);
  const [msg, say] = useState(""),
    [fast, speed] = useState(false),
    [warning, warn] = useState("");
  const practice = g.mode === "练习" || g.mode === "分支";
  const mine = human(s),
    done = s.phase === "done";
  function commit(a: string) {
    const t = performance.now();
    const error = reason(s, a);
    if (error) {
      say(error);
      return;
    }
    const after = step(s, a);
    performance.measure("rules", { start: t });
    let note = "";
    if (mine && practice && s.phase === "bid") {
      const opt = advise(visible(s, 2));
      if (opt.key && a !== opt.a)
        note = "叫品合法。按约定可叫 " + label(opt.a) + "。" + opt.why;
    }
    if (mine) say(note);
    nav(
      {},
      {
        ...g,
        version: g.version + 1,
        actions: [...g.actions, a],
        done: after.phase === "done",
      },
    );
  }
  useEffect(() => {
    if (review || done || mine || g.paused) return;
    const view = visible(s, controller(s));
    const { id, version } = g;
    let worker: Worker | undefined,
      finished = false,
      display: number;
    const begin = performance.now();
    function receive(a?: string) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      worker?.terminate();
      if (!a || reason(s, a)) {
        warn("机器人响应异常或超时，已降级为本地策略。");
        a = decide(view).a;
      }
      const complex =
        view.contract &&
        controller(view) === view.contract.d &&
        legal(view).length >= 4;
      performance.measure(complex ? "ai-multi" : "ai", { start: begin });
      const delay = fast
        ? 0
        : s.trick.length === 0 && s.plays.length
          ? 950
          : 480;
      display = window.setTimeout(() => commit(a), delay);
    }
    const timer = window.setTimeout(() => receive(), 1800);
    try {
      worker = new Worker(new URL("./worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }) => {
        if (data.id === id && data.version === version) receive(data.a);
      };
      worker.onerror = () => receive();
      worker.postMessage({ id, version, view: { ...view, n: 0 } });
    } catch {
      receive();
    }
    return () => {
      finished = true;
      worker?.terminate();
      clearTimeout(timer);
      clearTimeout(display);
    };
  }, [g, review, fast]);
  const prior = states.findLastIndex(
    (x, i) => i < pos && (review || i >= (g.fork ?? 0)) && human(x),
  );
  const jump = (cursor: number) => nav({ page: "review", cursor });
  function fork() {
    const branch = {
      ...g,
      id: crypto.randomUUID(),
      time: Date.now(),
      origin: g.id,
      fork: pos,
      mode: "分支" as const,
      actions: g.actions.slice(0, pos),
      done: false,
      paused: false,
      version: 0,
    };
    nav({ page: "table", active: branch.id }, branch);
  }
  return (
    <div className="desk">
      <div>
        {full && (
          <div className="notice">
            全牌分析 · 赛后可见，不能据此判断当时的选择
          </div>
        )}
        <Table s={s} full={full} act={!review && mine ? commit : undefined} />
        {full && (
          <aside>
            <h3>初始四手牌 · 大牌点与牌型</h3>
            {g.initial.hands.map((h, p) => {
              const { points, shape } = values(h);
              return (
                <p key={p}>
                  <b>
                    {seats[p]} · {points} 点 · {shape}
                  </b>
                  　{h.map(label).join(" ")}
                </p>
              );
            })}
            <p>本步剩余张数按 ♠ ♥ ♦ ♣ 排列</p>
            {s.hands.map((h, p) => (
              <div key={p} className="line">
                {seats[p]}家 <b>{values(h).lengths.reverse().join("　")}</b>
              </div>
            ))}
          </aside>
        )}
      </div>
      <aside>
        <small>
          {review ? g.mode + "回放" : g.mode + "模式"}　·　{role(s)}
        </small>
        {review ? (
          <>
            <h2>
              第 {pos} / {end} 步
            </h2>
            <input
              type="range"
              aria-label="回放步骤"
              min={0}
              max={end}
              value={pos}
              onChange={(e) => jump(+e.target.value)}
            />
            <div className="row">
              <button disabled={!pos} onClick={() => jump(pos - 1)}>
                上一步
              </button>
              <button disabled={pos === end} onClick={() => jump(pos + 1)}>
                下一步
              </button>
            </div>
            <div className="row">
              <button disabled={prior < 0} onClick={() => jump(prior)}>
                上个决策
              </button>
              <button disabled={!nextPoint} onClick={() => jump(nextPoint!.i)}>
                下个决策
              </button>
            </div>
            <button aria-pressed={full} onClick={() => reveal(!full)}>
              {full ? "返回当时视角" : "切换全牌分析"}
            </button>
            {pos > 0 && (
              <p>
                刚才 · {seats[states[pos - 1].turn]}家{" "}
                {label(g.actions[pos - 1])}
              </p>
            )}
            {point && (
              <>
                <h3>当时的选择 · {label(point.action)}</h3>
                <p>{point.text}</p>
                <button
                  onClick={() =>
                    nav({ page: "lesson", lesson: at(point.lesson) })
                  }
                >
                  练习 · {point.lesson}
                </button>
              </>
            )}
            {points.length > 0 && (
              <details>
                <summary>决策目录 · {points.length} 次</summary>
                {points.map((x) => (
                  <button className="item" key={x.i} onClick={() => jump(x.i)}>
                    第 {x.i + 1} 步 · {label(x.action)}
                    {x.match === false ? " · 偏离约定" : ""}
                  </button>
                ))}
              </details>
            )}
            {mine && (
              <button className="primary" onClick={fork}>
                从这里重打
              </button>
            )}
          </>
        ) : (
          !done && (
            <>
              <h2>
                {mine
                  ? s.phase === "bid"
                    ? "请选择叫品"
                    : s.turn === 2
                      ? "轮到你出牌"
                      : "请为明手出牌"
                  : seats[s.turn] + "家思考中"}
              </h2>
              {mine && s.phase === "bid" && <BidBox key={pos} act={commit} />}
              <p role="status">{msg}</p>
              {warning && <p role="alert">{warning}</p>}
              {practice && (
                <div className="row">
                  {mine && (
                    <button onClick={() => say(adviceText(visible(s, 2)))}>
                      决策提示
                    </button>
                  )}
                  <button
                    disabled={prior < 0}
                    onClick={() => {
                      say("");
                      nav(
                        {},
                        {
                          ...g,
                          paused: false,
                          version: g.version + 1,
                          actions: g.actions.slice(0, prior),
                        },
                      );
                    }}
                  >
                    悔牌
                  </button>
                </div>
              )}
              {s.contract?.d === 0 && (
                <button
                  onClick={() =>
                    nav({}, { ...g, paused: !g.paused, version: g.version + 1 })
                  }
                >
                  {g.paused ? "继续观察" : "暂停观察"}
                </button>
              )}
              {!g.paused && (
                <button aria-pressed={fast} onClick={() => speed(!fast)}>
                  {fast
                    ? "恢复常速"
                    : s.contract?.d === 0
                      ? "快速看完"
                      : "快速出牌"}
                </button>
              )}
            </>
          )
        )}
        {done && (
          <>
            <Settlement s={s} />
            {!review && (
              <button className="primary" onClick={() => jump(end)}>
                复盘本副
              </button>
            )}
          </>
        )}
        {g.origin && (
          <>
            <p>分支不计入统计。一次结果不足以判断策略优劣。</p>
            <button
              onClick={() =>
                nav({ page: "review", active: g.origin!, cursor: g.fork! })
              }
            >
              返回原局
            </button>
          </>
        )}
        {s.contract && (
          <details>
            <summary>竞叫过程</summary>
            <Calls s={s} />
          </details>
        )}
        <RulesGuide />
        <System />
      </aside>
    </div>
  );
}
