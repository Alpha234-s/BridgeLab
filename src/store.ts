import { openDB } from "idb";
import type { Game, Book } from "./model";
export const db = openDB("bridgelab", 1, {
  upgrade(d) {
    d.createObjectStore("book");
    d.createObjectStore("games");
  },
});
async function persist(book: Book, g?: Game) {
  const tx = (await db).transaction(["book", "games"], "readwrite");
  await Promise.all([
    tx.objectStore("book").put(book, 1),
    g && tx.objectStore("games").put(g, g.id),
    tx.done,
  ]);
}
// 同一标签页立即刷新时，补写尚未提交的事务。按写入顺序恢复。
const key = "bridgelab.pending";
type Pending = { book: Book; g?: Game };
let pending: Pending[] = [];
export async function recover() {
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
