import type { Book, Game } from "./model";

export type Backup = {
  format: 1;
  profile: string;
  updatedAt: number;
  book: Book;
  games: Game[];
};

export const backupPath = "/api/backup";
