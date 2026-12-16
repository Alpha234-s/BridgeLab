import { useMemo, useState } from "react";
import { type Game } from "./model";
import { vulText } from "./rules";
import { summarize } from "./review";
const rate = (n: number, d: number) =>
  d ? Math.round((n * 100) / d) + "%（" + n + " / " + d + "）" : "暂无数据";
export function Stats({ games }: { games: Game[] }) {
  const [vul, setVul] = useState(-1);
  const all = useMemo(() => summarize(games), [games]);
  const rows = all.filter((x) => vul < 0 || x.vul === vul);
  const decl = rows.filter((x) => x.role === "庄家"),
    def = rows.filter((x) => x.role === "防守");
  const bids = rows.flatMap((x) => x.bids),
    known = bids.filter((x) => x.match !== undefined);
  const errors = new Map<string, number>();
  for (const x of known)
    if (!x.match && x.key) errors.set(x.key, (errors.get(x.key) ?? 0) + 1);
  const common = [...errors]
    .filter((x) => x[1] >= 2)
    .sort((a, b) => b[1] - a[1]);
  return (
    <details className="stats">
      <summary>
        正式统计 · {all.length ? all.length + " 副" : "暂无数据"}
      </summary>
      <p>
        只计已结束的标准原局。练习、考核、分支和未完局排除。明手与全不叫仅参与总数和适用的竞叫统计。
      </p>
      <select
        aria-label="筛选局况"
        value={vul}
        onChange={(e) => setVul(Number(e.target.value))}
      >
        <option value={-1}>全部局况</option>
        {vulText.map((v, i) => (
          <option key={i} value={i}>
            {v}
          </option>
        ))}
      </select>
      <h3>样本 {rows.length} 副</h3>
      <div className="line">
        做庄完成率<b>{rate(decl.filter((x) => x.made).length, decl.length)}</b>
      </div>
      <div className="line">
        防守击宕率<b>{rate(def.filter((x) => !x.made).length, def.length)}</b>
      </div>
      <div className="line">
        叫牌约定符合率
        <b>{rate(known.filter((x) => x.match).length, known.length)}</b>
      </div>
      <p>
        仅计你的明确约定。排除未覆盖的 {bids.length - known.length} 次叫牌。
      </p>
      <h3>重复偏离约定（至少两次）</h3>
      {common.length
        ? common.map(([key, n]) => (
            <div className="line" key={key}>
              {key}
              <b>
                {n} / {known.filter((x) => x.key === key).length} 次
              </b>
            </div>
          ))
        : "暂无数据"}
      <h3>最近 {Math.min(rows.length, 10)} 副 · 南北原始分</h3>
      {rows.length
        ? rows.slice(0, 10).map((x) => (
            <div className="line" key={x.g.id}>
              第 {x.g.initial.n} 副 · {x.role} · {vulText[x.vul]}
              <b>
                {x.ns > 0 ? "+" : ""}
                {x.ns}
              </b>
            </div>
          ))
        : "暂无数据"}
    </details>
  );
}
