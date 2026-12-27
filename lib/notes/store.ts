import Dexie, { liveQuery } from "dexie";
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

export async function removeNotesFromDevice(userId: string) {
  await openNotes(userId).delete();
  open.delete(userId);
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

export const watchNote = (db: NotesDatabase, id: string) =>
  liveQuery(() => db.notes.get(id));

export const pendingUpdates = (db: NotesDatabase) =>
  db.updates
    .where("[pending+noteId]")
    .between([1, Dexie.minKey], [1, Dexie.maxKey]);

export const pendingDeletions = (db: NotesDatabase) =>
  db.notes.where({ deletePending: 1 });

/** How many notes have something the server does not. */
export const countPending = async (db: NotesDatabase) => {
  const [edited, deleted] = await Promise.all([
    pendingUpdates(db).uniqueKeys(),
    pendingDeletions(db).count(),
  ]);
  return edited.length + deleted;
};

/** Empties a note, leaving only the marker. */
export const eraseNote = (db: NotesDatabase, id: string, deletePending?: 1) =>
  db.transaction("rw", db.notes, db.updates, async () => {
    const now = Date.now();
    await db.notes.update(id, {
      title: "",
      content: "",
      updatedAt: now,
      deletedAt: now,
      deletePending,
    });
    await db.updates.where({ noteId: id }).delete();
  });

export const deleteNote = (db: NotesDatabase, id: string) =>
  eraseNote(db, id, 1);
