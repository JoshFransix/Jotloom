import { liveQuery } from "dexie";
import { NotesDatabase } from "./database";

const open = new Map<string, NotesDatabase>();

/** Each person has a database of their own, so accounts on one device never mix. */
export function openNotes(userId: string) {
  let db = open.get(userId);
  if (!db) {
    db = new NotesDatabase(`jotloom-${userId}`);
    open.set(userId, db);
  }
  return db;
}

/** Newest first, and again whenever something changes in any tab. */
export const watchNotes = (db: NotesDatabase) =>
  liveQuery(() =>
    db.notes
      .orderBy("createdAt")
      .reverse()
      .filter(({ deletedAt }) => !deletedAt)
      .toArray(),
  );

export const deleteNote = (db: NotesDatabase, id: string) =>
  db.transaction("rw", db.notes, db.updates, async () => {
    const now = Date.now();
    await db.notes.update(id, {
      title: "",
      content: "",
      updatedAt: now,
      deletedAt: now,
    });
    await db.updates.where({ noteId: id }).delete();
  });
