import { useMemo } from "react";
import { type Game, type Book, type Nav, fresh, type Progress } from "./model";
import { seats, label, reason, step, winner, trump } from "./rules";
import { Table, BidBox, System } from "./Table";
import { RulesGuide } from "./RulesGuide";
import {
  topics,
  chapters,
  taskFor,
  at,
  finishTrick,
  exam,
  graduates,
} from "./course";

type Props = { book: Book; nav: Nav; games: Game[] };
function Directory({ book, nav, games }: Props) {
  const progress = (name: string) => book.progress[at(name)] ?? fresh();
  const earned = graduates(games);
  const declared = earned.some((x) => x.role === "庄家"),
    defended = earned.some((x) => x.role === "防守");
  const correct = book.quiz.filter(Boolean).length;
  const legalPass = progress("跟牌").mastered && progress("缺门").mastered;
  const targetPass = progress("目标墩数").mastered;
  const graduation =
    earned.length >= 3 &&
    declared &&
    defended &&
    book.quiz.length >= 10 &&
    correct >= 9 &&
    legalPass &&
    targetPass;
  function enter(name: string, skip = false) {
    const lesson = at(name),
      p = progress(name);
    nav({
      page: "lesson",
      lesson,
      progress: {
        ...book.progress,
        [lesson]: skip
          ? {
              ...fresh(),
              index: p.index + 1,
              mastered: p.mastered,
              errors: p.errors,
            }
          : p,
      },
    });
  }
  function launch(n: number, guided = false) {
    if (guided) {
      const g = { ...exam(n), mode: "练习" as const };
      nav({ page: "table", active: g.id }, g);
      return;
    }
    const g =
      games.find((x) => x.mode === "考核" && !x.done && x.initial.n === n) ??
      exam(n);
    nav({ page: "table", active: g.id }, g);
  }
  return (
    <section className="directory">
      <h1>学习桥牌</h1>
      <p>
        先看示范，再在牌桌上练。每个要点连续独立答对 3
        道不同牌例即可掌握。已有基础可以直接测验。
      </p>
      <RulesGuide />
      <button
        className="primary item"
        onClick={() => enter(topics[book.lesson])}
      >
        继续学习 · {topics[book.lesson]} <span>→</span>
      </button>
      <button className="item" onClick={() => enter(topics[0])}>
        入门 · 赢下这一墩 <span>→</span>
      </button>
      {chapters.map(([title, ...list], j) => (
        <details
          open={list.includes(topics[book.lesson]) || j === 0 || j === 11}
          key={title}
        >
          <summary>
            {j + 1}. {title}　
            {j < 11
              ? list.filter((t) => progress(t).mastered).length +
                " / " +
                list.length
              : ""}
          </summary>
          {j === 11 ? (
            <>
              <p>
                先在练习模式走完一副，再从固定竞叫的首攻开始考核。做庄时控制南北，防守时只打南家。每副独立完成
                13 墩。
              </p>
              <div className="row">
                <button onClick={() => launch(4, true)}>引导做庄</button>
                <button onClick={() => launch(7, true)}>引导防守</button>
              </div>
              {[4, 3, 5, 7].map((n) => (
                <button className="item" key={n} onClick={() => launch(n)}>
                  第 {n} 副 · {n === 4 || n === 5 ? "做庄" : "防守"}
                  <span>
                    {games.some(
                      (g) => g.mode === "考核" && g.initial.n === n && g.done,
                    )
                      ? "已完成 · 再打"
                      : "进入牌桌"}{" "}
                    →
                  </span>
                </button>
              ))}
            </>
          ) : (
            list.map((t) => {
              const p = progress(t);
              return (
                <div className="line" key={t}>
                  <button onClick={() => enter(t)}>{t}</button>
                  <small>{p.mastered ? "已掌握" : p.streak + " / 3"}</small>
                  <button onClick={() => enter(t, true)}>直接测验</button>
                </div>
              );
            })
          )}
        </details>
      ))}
      <h2>{graduation ? "已达到毕业条件" : "毕业进度"}</h2>
      <p>
        独立牌局 {earned.length} / 3 · 做庄 {declared ? "✓" : "未完成"} · 防守{" "}
        {defended ? "✓" : "未完成"}
        <br />
        合法出牌 {legalPass ? "✓" : "待通过跟牌和缺门"} · 定约目标{" "}
        {targetPass ? "✓" : "待通过目标墩数"}
        <br />
        最近 10 道独立叫牌题答对 {correct} / {book.quiz.length}，需答满 10
        题且至少 9 题正确。
      </p>
      <p>
        计入标准原局与不同考核牌。练习、分支、明手旁观和全不叫不计。尚未完成真实新手可用性验证。
      </p>
      <System />
    </section>
  );
}
function Exercise({ book, nav }: Props) {
  const id = book.lesson,
    name = topics[id],
    p = book.progress[id] ?? fresh();
  const task = useMemo(() => taskFor(name, p.index), [name, p.index]);
  const { kind, answer, tip, title } = task;
  const guided = p.index === 0 || p.demo;
  const demo =
    p.demo || (guided && id !== 0 && !p.hinted && !p.passed && !p.feedback);
  const attempt = p.played;
  const shown = attempt
    ? kind === "play"
      ? finishTrick(task, attempt)
      : step(task.s, attempt)
    : task.s;
  const update = (patch: Partial<Progress>, quiz = book.quiz) =>
    nav({ progress: { ...book.progress, [id]: { ...p, ...patch } }, quiz });
  const reset = (changes: Partial<Progress>) =>
    update({
      hinted: false,
      feedback: "",
      passed: false,
      played: "",
      demo: false,
      remedy: false,
      ...changes,
    });
  function answerNow(a: string) {
    if (p.passed || attempt) return;
    const error = kind === "play" || kind === "bid" ? reason(task.s, a) : "";
    const ok = !error && (answer === a || !!task.accept?.includes(a));
    const independent = !guided && !p.hinted && !p.feedback;
    const streak = ok && independent ? p.streak + 1 : 0;
    const miss = ok ? 0 : p.miss + 1;
    const quiz =
      kind === "bid" && independent ? [...book.quiz, ok].slice(-10) : book.quiz;
    let why = error;
    const played = !error && (kind === "play" || kind === "bid") ? a : "";
    if (!why && kind === "play") {
      const end = finishTrick(task, a);
      why = "合法。";
      if (!end.trick.length) {
        const win = winner(end.plays.slice(-4), trump(end.contract!));
        why +=
          seats[win.p] +
          "家用 " +
          label(win.c) +
          " 赢墩，下一墩由" +
          seats[win.p] +
          "家领出。";
      }
      why +=
        name === "赢下这一墩" && p.index !== 2
          ? "无将时领出花色最大的牌赢。本题要争这一墩，实战不必每墩都争。"
          : tip;
      if (!ok) why += " 这次没有达到练习目标。";
    }
    if (!why && kind === "bid")
      why =
        (ok
          ? "符合搭档约定。"
          : "叫品合法。按约定应选 " + label(answer) + "。") + tip;
    if (!why)
      why =
        (ok ? "答对了。" : "你选了 " + a + "，本题答案是 " + answer + "。") +
        tip;
    update(
      {
        feedback: why,
        played,
        passed: ok,
        streak,
        mastered: p.mastered || streak >= 3,
        miss,
        remedy: miss >= 2,
        hinted: !independent || !ok,
        errors: ok ? p.errors : [...p.errors, why].slice(-10),
      },
      quiz,
    );
  }
  const next = () => reset({ index: p.index + 1, miss: 0, streak: p.streak });
  const directory = () => nav({ page: "learn" });
  const showTip = p.hinted || guided || p.remedy;
  const locked = !!attempt || p.passed || demo || p.remedy;
  const toNext = () =>
    id === 0
      ? nav({ lesson: 1 })
      : id < at("宕墩")
        ? nav({ lesson: id + 1 })
        : directory();
  return (
    <div className="desk lesson">
      <Table
        s={shown}
        quiz={name}
        act={!locked && kind === "play" ? answerNow : undefined}
        selectSeat={
          kind === "seat"
            ? (x) => {
                if (!locked) answerNow(seats[x]);
              }
            : undefined
        }
        mark={showTip && id !== 0 ? answer : ""}
      />
      <aside>
        <small>
          {id === 0 ? "第一课" : name} ·{" "}
          {demo ? "一步示范" : guided || p.hinted ? "引导操作" : "独立尝试"}　
          {p.mastered ? "已掌握" : p.streak + " / 3"}
        </small>
        <h2>{title}</h2>
        <RulesGuide
          key={"guide-" + id + "-" + p.index}
          onRead={
            !guided && !p.hinted && !p.passed
              ? () =>
                  update({
                    hinted: true,
                    streak: 0,
                    feedback: "这题看过规则，算作练习。下一题可独立尝试。",
                  })
              : undefined
          }
        />
        {showTip && !p.feedback && <p>{tip}</p>}
        {demo && (
          <>
            <p>
              示范选择　<b>{label(answer)}</b>
            </p>
            <button
              className="primary"
              onClick={() => update({ demo: false, hinted: true })}
            >
              跟着做
            </button>
          </>
        )}
        {!locked && kind === "choice" && (
          <div className="choices">
            {task.options!.map((x) => (
              <button key={x} onClick={() => answerNow(x)}>
                {x}
              </button>
            ))}
          </div>
        )}
        {!locked && kind === "bid" && <BidBox key={p.index} act={answerNow} />}
        <p role="status">{p.feedback}</p>
        {p.remedy ? (
          <>
            <p>
              先看一步示范。{tip} 本题可选 {label(answer)}。
            </p>
            <button
              className="primary"
              onClick={() => reset({ index: p.index + 1, demo: true, miss: 0 })}
            >
              换题补习
            </button>
            {attempt && (
              <button onClick={() => reset({ hinted: true, miss: 0 })}>
                回到这个选择
              </button>
            )}
          </>
        ) : (
          <>
            {p.passed && (
              <button className="primary" onClick={p.mastered ? toNext : next}>
                {p.mastered ? "下一个要点" : "换牌验证"}
              </button>
            )}
            {attempt && (
              <button
                onClick={() =>
                  reset({ hinted: true, streak: p.passed ? 0 : p.streak })
                }
              >
                回到这个选择
              </button>
            )}
            {!p.passed && !attempt && !demo && (
              <button
                onClick={() =>
                  update({
                    hinted: true,
                    streak: 0,
                    feedback: "提示 · " + tip + " 可选 " + label(answer),
                  })
                }
              >
                查看提示
              </button>
            )}
          </>
        )}
        <div className="row">
          <button onClick={() => reset({ demo: true, miss: 0, streak: 0 })}>
            重新演示
          </button>
          <button
            onClick={() => (id > 0 ? nav({ lesson: id - 1 }) : directory())}
          >
            {id > 0 ? "前置知识" : "课程目录"}
          </button>
        </div>
        {p.errors.length > 0 && (
          <details>
            <summary>最近错因</summary>
            {p.errors
              .slice(-3)
              .reverse()
              .map((x, i) => (
                <p key={i}>{x}</p>
              ))}
          </details>
        )}
        {kind === "bid" && (
          <System
            key={"system-"+id+"-"+p.index}
            onRead={() => {
              if (!p.passed && !guided)
                update({
                  hinted: true,
                  streak: 0,
                  feedback: "查看体系卡的题不计入独立通过。",
                });
            }}
          />
        )}
      </aside>
    </div>
  );
}
export function Learn(props: Props) {
  return props.book.page === "learn" ? (
    <Directory {...props} />
  ) : (
    <Exercise {...props} />
  );
}
