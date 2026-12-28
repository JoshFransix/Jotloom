import * as Y from "yjs";
import type { NotesDatabase, NoteUpdate } from "./database";

/** Notes with more changes than this get them folded together. */
export const FOLD_AFTER = 200;

export function docFrom(rows: NoteUpdate[]) {
  const doc = new Y.Doc();
  doc.transact(() => rows.forEach(({ data }) => Y.applyUpdate(doc, data)));
  return doc;
}

export function textOf(rows: NoteUpdate[]) {
  const doc = docFrom(rows);
  return {
    title: doc.getText("title").toString(),
    content: doc.getText("content").toString(),
  };
}

/** Belongs in a transaction. Changes the server has stay apart from the rest. */
export async function foldRows(db: NotesDatabase, rows: NoteUpdate[]) {
  await db.updates.bulkDelete(rows.map(({ seq }) => seq));
  let lastSeq = 0;
  for (const pending of [undefined, 1] as const) {
    const group = rows.filter((row) => row.pending === pending);
    if (group.length === 0) continue;
    lastSeq = await db.updates.add({
      noteId: group[0]!.noteId,
      data: Y.mergeUpdates(group.map(({ data }) => data)),
      ...(pending && { pending }),
    });
  }
  return lastSeq;
}
