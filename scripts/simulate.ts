import {
  deal,
  deck,
  random,
  replay,
  start,
  step,
  legal,
  next,
  winner,
  trump,
  side,
} from "../src/rules";
import assert from "node:assert/strict";
const first = +(process.argv[2] ?? 1),
  count = +(process.argv[3] ?? 1000);
assert(Number.isSafeInteger(first) && first>=0 && Number.isSafeInteger(count) && count > 0);
const begin = performance.now();
let passed = 0,
  steps = 0;
for (let seed = first; seed < first + count; seed++) {
  const rng = random(seed),
    d = deal(seed || 16, rng),
    actions: string[] = [];
  try {
    let s = start(d);
    const states = [s];
    assert(d.hands.every((h) => h.length === 13));
    const remaining = new Set(d.hands.flat());
    assert(remaining.size === 52 && deck.every((c) => remaining.has(c)));
    while (s.phase !== "done") {
      const choices = legal(s);
      const a =
        s.phase === "bid" && rng() < 0.45
          ? "P"
          : choices[Math.floor(rng() * choices.length)];
      const p = s.turn;
      if (s.phase === "bid") assert(p === (s.dealer + actions.length) % 4);
      else {
        assert(s.hands[p].includes(a) && remaining.delete(a));
        if (s.trick.length && s.trick[0].c[0] !== a[0])
          assert(s.hands[p].every((c) => c[0] !== s.trick[0].c[0]));
      }
      const after = step(s, a, p);
      if (s.phase === "play") {
        const leader =
          s.trick.length === 3
            ? winner([...s.trick, { c: a, p }], trump(s.contract!)).p
            : next(p);
        assert(
          after.turn === leader &&
            after.wins[side(leader)] ===
              s.wins[side(leader)] + Number(s.trick.length === 3),
        );
        assert(
          after.hands.reduce((n, h) => n + h.length, 0) === remaining.size,
        );
      } else if (after.contract) assert(after.turn === next(after.contract.d));
      actions.push(a);
      states.push(after);
      s = after;
      assert(actions.length < 500);
    }
    if (s.contract)
      assert(
        s.plays.length === 52 &&
          s.wins[0] + s.wins[1] === 13 &&
          !remaining.size,
      );
    else {
      assert(actions.join("") === "PPPP" && remaining.size === 52);
      passed++;
    }
    assert.deepEqual(replay(d, actions), states);
    steps += actions.length;
  } catch (e) {
    console.error({ seed, actions });
    throw e;
  }
}
console.log({
  first,
  last: first + count - 1,
  count,
  passedOut: passed,
  steps,
  seconds: (performance.now() - begin) / 1000,
});
