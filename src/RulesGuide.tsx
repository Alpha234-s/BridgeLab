import { useRef, useState } from "react";
import { BookOpen, X } from "lucide-react";
import { label, names, ranks, seats, suits, target, winner } from "./rules";

const example = [
  { p: 3, c: "♣9" },
  { p: 0, c: "♣K" },
  { p: 1, c: "♥2" },
  { p: 2, c: "♠A" },
];

export function RulesGuide({ onRead }: { onRead?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [trump, setTrump] = useState("NT");
  const best = winner(example, trump);
  return (
    <>
      <button
        className="guide-open"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current!.showModal();
          onRead?.();
        }}
      >
        <BookOpen size={19} aria-hidden="true" />
        新手规则{onRead && "（展开算提示）"}
      </button>
      <dialog className="guide" ref={dialog} aria-labelledby="guide-title">
        <div className="guide-head">
          <h2 id="guide-title">新手规则</h2>
          <button aria-label="收起规则" onClick={() => dialog.current!.close()}>
            <X aria-hidden="true" />
          </button>
        </div>
        <div
          className="guide-body"
          tabIndex={0}
          role="region"
          aria-label="规则正文"
        >
          <p>
            你坐南，和北家一队，东西一队。每人 13 张牌。四家顺时针各出一张，
            这四张合起来叫<b>一墩</b>。一副牌共打 13 墩。
          </p>
          <h3>哪张牌大？</h3>
          <p>同一花色里，A 最大，2 最小。下面从大到小排列。</p>
          <div className="rank-order">
            {[...ranks].reverse().map((r) => (
              <b key={r}>{r === "T" ? "10" : r}</b>
            ))}
          </div>
          <h3>可以出什么花色？</h3>
          <div className="suit-list">
            {suits.map((s, i) => (
              <span key={s} className={"♥♦".includes(s) ? "red" : ""}>
                <b>{s}</b> {names[i]}
              </span>
            ))}
          </div>
          <p>
            每墩第一张叫<b>领出</b>。领出梅花，你有梅花就必须跟一张梅花，
            大小任选。手里一张梅花都没有叫<b>缺门</b>，这时可以出任意牌。
          </p>
          <p>
            叫牌时，同一阶从低到高是
            ♣、♦、♥、♠、NT。打牌时，花色不按这个顺序比大小。
          </p>
          <h3>谁赢这一墩？</h3>
          <p>
            叫牌决定哪种花色是<b>将牌</b>。NT
            表示无将。缺门时可以出将牌，也可以留着。
            一墩里有将牌，最大的将牌赢。没有将牌，就看谁出的领出花色最大。赢家领出下一墩。
          </p>
          <div className="trick-example">
            <b>试一试 · 同样四张牌</b>
            <p>
              西家先出 ♣9，东、南都没有梅花。切换下面的条件，看看赢家怎么变。
            </p>
            <div className="row">
              <button
                aria-pressed={trump === "NT"}
                onClick={() => setTrump("NT")}
              >
                无将 NT
              </button>
              <button
                aria-pressed={trump === "♥"}
                onClick={() => setTrump("♥")}
              >
                红心为将
              </button>
            </div>
            <div className="example-cards">
              {example.map(({ p, c }) => (
                <span key={p} className={p === best.p ? "won" : ""}>
                  {seats[p]}
                  <b className={"♥♦".includes(c[0]) ? "red" : ""}>{label(c)}</b>
                </span>
              ))}
            </div>
            <div aria-live="polite">
              <b>
                {seats[best.p]}家用 {label(best.c)} 赢墩。
              </b>
              {trump === "NT"
                ? "只比梅花，K 大过 9。黑桃 A 虽大，也赢不了。"
                : "红心 2 是这墩唯一的将牌，能赢过梅花 K。这叫将吃。"}
            </div>
          </div>
          <h3>整副牌怎么算赢？</h3>
          <p>
            打牌前，两队轮流叫牌，争取决定将牌和目标墩数。最后定下的目标叫
            <b>定约</b>。拿到定约的一队是庄家方，另一队是防守方。
          </p>
          <p>
            庄家方的目标是<b>6 加上叫牌的数字</b>。3NT 表示无将，至少赢{" "}
            {target("3NT")} 墩。 4♠ 表示黑桃为将，至少赢 {target("4♠")} 墩。
          </p>
          <p>
            以 4♠ 为例，庄家方赢 10 墩就完成定约，赢 11 墩叫超一墩。即使赢了 9
            墩、对方只赢 4 墩，庄家方仍差一墩，叫<b>宕一</b>，防守方赢。
            如果四家一开始都不叫，双方均为 0 分。
          </p>
        </div>
      </dialog>
    </>
  );
}
