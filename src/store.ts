import { openDB } from "idb";
import type { Game, Book } from "./model";
import { backupPath, type Backup } from "./backup";
export const db = openDB("bridgelab", 1, {
  upgrade(d) {
    d.createObjectStore("book");
    d.createObjectStore("games");
  },
});
let profile: string = crypto.randomUUID();
let updatedAt = 0;
let diskTime = 0;
const headers = { "X-BridgeLab": "backup" };
export const backupFailed =
  "文件备份失败，进度仍保存在当前浏览器。请检查本地服务和 backups 目录后刷新。";
export const backupConflict =
  "文件备份与当前进度冲突，已停止覆盖。请保留当前浏览器数据并检查 backups/progress.json。";

export async function initialize() {
  const d = await db;
  const meta = await d.get("book", "meta");
  if (meta) ({ profile, updatedAt } = meta);
  await recover();
  const [book, games, lastSynced] = await Promise.all([
    d.get("book", 1),
    d.getAll("games"),
    d.get("book", "synced"),
  ]);
  let warning = "";
  try {
    const response = await fetch(backupPath, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw Error();
    const disk: Backup | null = await response.json();
    if (disk) {
      diskTime = disk.updatedAt;
      if (!book && !games.length) {
        const tx = d.transaction(["book", "games"], "readwrite");
        await Promise.all([
          tx.objectStore("book").put(disk.book, 1),
          tx.objectStore("book").put(diskTime, "synced"),
          tx
            .objectStore("book")
            .put({ profile: disk.profile, updatedAt: diskTime }, "meta"),
          ...disk.games.map((g) => tx.objectStore("games").put(g, g.id)),
          tx.done,
        ]);
        profile = disk.profile;
        updatedAt = diskTime;
        return { book: disk.book, games: disk.games, warning: "" };
      }
      // 只有本机从上次成功备份继续操作时，才允许刷新后补写。
      if (
        disk.profile !== profile ||
        (diskTime !== updatedAt && diskTime !== lastSynced)
      )
        warning = backupConflict;
      else if (diskTime === updatedAt && diskTime !== lastSynced)
        await d.put("book", diskTime, "synced");
    }
    if (book && !updatedAt) await persist(book);
    if (book && !warning && updatedAt > diskTime)
      await writeBackup({ format: 1, profile, updatedAt, book, games });
  } catch {
    warning = backupFailed;
  }
  return { book, games, warning };
}

async function writeBackup(data: Backup) {
  const response = await fetch(backupPath, {
    method: "PUT",
    headers: {
      ...headers,
      "Content-Type": "application/json",
      "X-Backup-Base": String(diskTime),
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(10000),
  });
  if (response.status !== 204)
    throw Error(response.status === 409 ? backupConflict : backupFailed);
  diskTime = data.updatedAt;
  await (await db).put("book", diskTime, "synced");
}

// 同时只写一份文件。写入期间新增的动作随下一份快照保存。
let running = false;
let dirty = false;
export async function backup(notify: (message: string) => void) {
  dirty = true;
  if (running) return;
  running = true;
  try {
    while (dirty) {
      dirty = false;
      const tx = (await db).transaction(["book", "games"]);
      const [book, games, meta] = await Promise.all([
        tx.objectStore("book").get(1),
        tx.objectStore("games").getAll(),
        tx.objectStore("book").get("meta"),
      ]);
      if (meta.updatedAt === diskTime) continue;
      await writeBackup({ format: 1, ...meta, book, games });
      notify("");
    }
  } catch (error) {
    notify(
      error instanceof Error && error.message === backupConflict
        ? backupConflict
        : backupFailed,
    );
  } finally {
    running = false;
  }
}

async function persist(book: Book, g?: Game) {
  const tx = (await db).transaction(["book", "games"], "readwrite");
  updatedAt = Math.max(Date.now(), updatedAt + 1);
  await Promise.all([
    tx.objectStore("book").put(book, 1),
    tx.objectStore("book").put({ profile, updatedAt }, "meta"),
    g && tx.objectStore("games").put(g, g.id),
    tx.done,
  ]);
}
// 同一标签页立即刷新时，补写尚未提交的事务。按写入顺序恢复。
const key = "bridgelab.pending";
type Pending = { book: Book; g?: Game };
let pending: Pending[] = [];
async function recover() {
  pending = JSON.parse(sessionStorage.getItem(key) ?? "[]");
  for (const { book, g } of pending) await persist(book, g);
  pending = [];
  sessionStorage.removeItem(key);
}
export async function save(book: Book, g?: Game) {
  const write = { book, g };
  pending.push(write);
  try {
    sessionStorage.setItem(key, JSON.stringify(pending));
  } finally {
    await persist(book, g);
  }
  pending = pending.filter((x) => x !== write);
  if (pending.length) sessionStorage.setItem(key, JSON.stringify(pending));
  else sessionStorage.removeItem(key);
}
