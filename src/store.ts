import { openDB } from "idb";
import type { Game, Book } from "./model";
export const db = openDB("bridgelab", 1, {
  upgrade(d) {
    d.createObjectStore("book");
    d.createObjectStore("games");
  },
});
export async function save(book: Book, g?: Game) {
  const tx = (await db).transaction(["book", "games"], "readwrite");
  await Promise.all([
    tx.objectStore("book").put(book, 1),
    g && tx.objectStore("games").put(g, g.id),
    tx.done,
  ]);
}
