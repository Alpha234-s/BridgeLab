import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type PreviewServer, type ViteDevServer } from "vite";
import { backupPath, type Backup } from "./src/backup.ts";
import { historyOf } from "./src/model.ts";
import { board, deck, legal } from "./src/rules.ts";
import { at, taskFor, topics } from "./src/course.ts";

const folder = resolve(
  process.env.BRIDGELAB_E2E === "1" ? "test-results/backups" : "backups",
);
const file = resolve(folder, "progress.json");

// 拒绝当前版本无法读取或重放的记录。
function parseBackup(json: string): Backup {
  const data: Backup = JSON.parse(json);
  const { book, games } = data;
  if (
    data.format !== 1 ||
    typeof data.profile !== "string" ||
    !data.profile ||
    !Number.isSafeInteger(data.updatedAt) ||
    data.updatedAt <= 0 ||
    !["home", "learn", "lesson", "lobby", "table", "review"].includes(
      book.page,
    ) ||
    !Number.isInteger(book.lesson) ||
    book.lesson < 0 ||
    book.lesson > at("宕墩") ||
    !Array.isArray(book.quiz) ||
    !book.quiz.every((v) => typeof v === "boolean") ||
    !book.progress ||
    Array.isArray(book.progress) ||
    !Object.entries(book.progress).every(
      ([key, p]) =>
        topics[+key] &&
        Number.isSafeInteger(p.index) &&
        p.index >= 0 &&
        typeof p.mastered === "boolean" &&
        Number.isInteger(p.streak) &&
        Number.isInteger(p.miss) &&
        (p.feedback === undefined || typeof p.feedback === "string") &&
        Array.isArray(p.errors) &&
        p.errors.every((x) => typeof x === "string"),
    ) ||
    !Array.isArray(games) ||
    new Set(games.map((g) => g.id)).size !== games.length
  )
    throw Error("Invalid backup");
  const progress = book.progress[book.lesson];
  if (
    progress?.played &&
    !legal(taskFor(topics[book.lesson], progress.index).s).includes(
      progress.played,
    )
  )
    throw Error("Invalid lesson action");
  for (const g of games) {
    const d = g.initial,
      cards = new Set(d.hands.flat());
    if (
      !g.id ||
      typeof g.id !== "string" ||
      !Number.isSafeInteger(d.n) ||
      d.n < 1 ||
      !["练习", "标准", "考核", "分支"].includes(g.mode) ||
      !Array.isArray(g.actions) ||
      d.hands.length !== 4 ||
      d.hands.some((h) => h.length !== 13) ||
      !deck.every((c) => cards.has(c)) ||
      board(d.n).dealer !== d.dealer ||
      board(d.n).vul !== d.vul ||
      (historyOf(g).at(-1)!.phase === "done") !== g.done
    )
      throw Error("Invalid game");
  }
  if (book.page === "table" || book.page === "review") {
    const active = games.find((g) => g.id === book.active);
    if (
      !active ||
      (book.page === "review" &&
        (!active.done ||
          !Number.isInteger(book.cursor) ||
          book.cursor < 0 ||
          book.cursor > active.actions.length))
    )
      throw Error("Invalid active game");
  }
  return data;
}

function install(server: ViteDevServer | PreviewServer) {
  server.middlewares.use(async (req, res, next) => {
    if (req.url !== backupPath) return next();
    const finish = (status: number, body = "") => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      res.end(body);
    };
    const host = req.headers.host ?? "";
    if (
      !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
        req.socket.remoteAddress ?? "",
      ) ||
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
      req.headers["x-bridgelab"] !== "backup" ||
      (req.headers.origin &&
        req.headers.origin !== "http://" + host &&
        req.headers.origin !== "https://" + host)
    )
      return finish(403);
    if (req.method !== "GET" && req.method !== "PUT") return finish(405);
    try {
      let incoming: Backup | undefined;
      if (req.method === "PUT") {
        let json = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          json += chunk;
          if (json.length > 16 * 1024 * 1024) return finish(413);
        }
        try {
          incoming = parseBackup(json);
        } catch {
          return finish(400);
        }
      }
      // 同一服务内，版本检查和替换之间不让其他请求插入。
      const current = existsSync(file)
        ? parseBackup(readFileSync(file, "utf8"))
        : null;
      if (!incoming) return finish(200, JSON.stringify(current));
      if (
        current &&
        (current.profile !== incoming.profile ||
          String(current.updatedAt) !== req.headers["x-backup-base"] ||
          current.updatedAt >= incoming.updatedAt)
      )
        return finish(409);
      mkdirSync(folder, { recursive: true });
      writeFileSync(file + ".tmp", JSON.stringify(incoming), { flush: true });
      renameSync(file + ".tmp", file);
      finish(204);
    } catch {
      finish(500);
    }
  });
}

export default defineConfig({
  server: {
    watch: { ignored: ["**/backups/**"] },
    fs: {
      deny: [
        ".env",
        ".env.*",
        "*.{crt,pem,key,p12,pfx,cer,der}",
        ".npmrc",
        ".yarnrc.yml",
        "**/.git/**",
        "**/backups/**",
      ],
    },
  },
  plugins: [
    {
      name: "bridgelab-backup",
      configureServer: install,
      configurePreviewServer: install,
    },
  ],
});
