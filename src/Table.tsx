import { useState } from "react";
import {
  type State,
  seats,
  label,
  contractName,
  vulText,
  partner,
  visible,
  target,
  strains,
} from "./rules";
import { card } from "./bot";
import { human } from "./model";
export function Face({ c }: { c: string }) {
  return (
    <span className={"face " + ("♥♦".includes(c[0]) ? "red" : "")}>
      <b>{label(c).slice(1)}</b>
      <i>{c[0]}</i>
    </span>
  );
}
function Hand({
  h,
  act,
  mark,
}: {
  h: string[];
  act?: (a: string) => void;
  mark?: string;
}) {
  return (
    <div className={h.length <= 5 ? "hand spaced" : "hand"}>
      {h.map((c) =>
        act ? (
          <button
            key={c}
            className={"paper " + (mark === c ? "mark" : "")}
            aria-label={label(c)}
            onClick={(e) => {
              if (e.detail < 2) act(c);
            }}
          >
            <Face c={c} />
          </button>
        ) : (
          <span key={c} className="paper">
            <Face c={c} />
          </span>
        ),
      )}
    </div>
  );
}
export function Calls({ s }: { s: State }) {
  return (
    <div className="calls">
      {seats.map((x) => (
        <b key={x}>{x}</b>
      ))}
      {Array.from({ length: s.dealer }, (_, i) => (
        <span key={-i - 1} />
      ))}
      {s.calls.map((c, i) => (
        <span key={i}>{label(c)}</span>
      ))}
    </div>
  );
}
export function Table({
  s,
  act,
  full = false,
  mark,
  quiz,
  selectSeat,
}: {
  s: State;
  act?: (a: string) => void;
  full?: boolean;
  mark?: string;
  quiz?: string;
  selectSeat?: (p: number) => void;
}) {
  const { contract: c, turn: p } = s,
    view = full ? s : visible(s, 2);
  const last = !s.trick.length && s.plays.length > 0;
  const trick = last ? s.plays.slice(-4) : s.trick;
  const num = Math.min(13, s.wins[0] + s.wins[1] + 1);
  const askAuction = quiz === "定约" || quiz === "庄家";
  const dummy = c && partner(c.d);
  const other = view.hands.findIndex((h, i) => i !== 2 && h.length > 0);
  const hand = (i: number) => (
    <Hand
      h={view.hands[i]}
      act={p === i && human(s) && s.phase === "play" ? act : undefined}
      mark={mark}
    />
  );
  const seat = (i: number) =>
    seats[i] +
    (c?.d === i
      ? " · 庄家"
      : dummy === i && s.plays.length
        ? " · 明手"
        : i === 2
          ? " · 你"
          : i === 0
            ? " · 搭档"
            : "");
  return (
    <div className="felt">
      <div className="bar">
        <span>
          第 {s.n} 副 · {vulText[s.vul]}
        </span>
        <strong>
          {askAuction || selectSeat
            ? seats[s.dealer] + "发牌"
            : c
              ? contractName(c) +
                " · " +
                seats[c.d] +
                "庄" +
                (quiz === "目标墩数" ? "" : " · 目标 " + target(c.bid))
              : seats[s.dealer] + "发牌"}
        </strong>
        <span>
          南北 {s.wins[0]}　东西 {s.wins[1]}
        </span>
      </div>
      {other >= 0 && !full && (
        <div className="dummy">
          {selectSeat ? "公开手牌" : other === 0 ? "" : seat(other)}
          {hand(other)}
        </div>
      )}
      {full &&
        [0, 1, 3].map((i) => (
          <div className="revealed" key={i}>
            {seat(i)}　{view.hands[i].map(label).join(" ")}
          </div>
        ))}
      <div className="arena">
        {seats.map((_, i) => {
          const cl =
            "seat p" + i + (i === p && s.phase !== "done" ? " active" : "");
          return selectSeat ? (
            <button
              key={i}
              className={"seat p" + i}
              onClick={() => selectSeat(i)}
            >
              {seats[i]}
            </button>
          ) : (
            <span className={cl} key={i}>
              {askAuction ? seats[i] : seat(i)}
            </span>
          );
        })}
        {c && !askAuction ? (
          <div className="center">
            {trick.map((x) => (
              <span className={"played paper p" + x.p} key={x.c}>
                <Face c={x.c} />
              </span>
            ))}
            {!trick.length && (
              <span>{s.plays.length ? "请领出" : "等待首攻"}</span>
            )}
          </div>
        ) : (
          <Calls s={s} />
        )}
      </div>
      <div className="turn" aria-live="polite">
        {selectSeat ? (
          "点选座位"
        ) : askAuction ? (
          "查看竞叫记录"
        ) : s.phase === "done" ? (
          "本副结束"
        ) : c ? (
          <>
            {last ? "上墩 " + seats[p] + "赢 · " : ""}第 {num} 墩 · {seats[p]}家
            {!s.trick.length ? "领出" : "出牌"}
            {human(s) && p !== 2 ? "（你控制）" : ""}
          </>
        ) : (
          "轮到" + seats[p] + "家叫牌"
        )}
      </div>
      <div className="south" aria-label="南家手牌">
        {hand(2)}
      </div>
    </div>
  );
}
export function BidBox({ act }: { act: (a: string) => void }) {
  const [level, set] = useState(1);
  return (
    <div className="bidbox">
      <div>
        {[1, 2, 3, 4, 5, 6, 7].map((i) => (
          <button key={i} aria-pressed={i === level} onClick={() => set(i)}>
            {i}
          </button>
        ))}
      </div>
      <div>
        {strains.map((t) => (
          <button
            key={t}
            className={"♥♦".includes(t) ? "red" : ""}
            onClick={(e) => {
              if (e.detail < 2) act(level + t);
            }}
          >
            {level + t}
          </button>
        ))}
      </div>
      <div>
        {["P", "X", "XX"].map((x) => (
          <button
            key={x}
            onClick={(e) => {
              if (e.detail < 2) act(x);
            }}
          >
            {label(x)}
          </button>
        ))}
      </div>
    </div>
  );
}
export function System({ onRead }: { onRead?: () => void }) {
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) onRead?.();
      }}
    >
      <summary>公开体系卡 · {card.version}</summary>
      <p>
        从发牌人起顺时针叫牌。阶数从 1 到 7，同阶依次升高为 ♣、♦、♥、♠、NT。♥ 和
        ♠ 是高花。有人叫出阶数后，连续三家不叫结束竞叫。
      </p>
      <p>A、K、Q、J 各计 4、3、2、1 点。均型为 {card.balanced.join("、")}。</p>
      {Object.entries(card.rules).map(([k, v]) => (
        <p key={k}>
          <b>{k}　</b>
          {v}
        </p>
      ))}
    </details>
  );
}
