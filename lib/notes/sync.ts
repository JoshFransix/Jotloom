import * as Y from "yjs";
import { fromBase64, toBase64 } from "./base64";
import type { NotesDatabase, NoteRecord, Role } from "./database";
import { docFrom, FOLD_AFTER, foldRows, textOf } from "./rows";
import { eraseNote, pendingDeletions, pendingUpdates } from "./store";

/** These match what the server accepts. */
const MAX_NOTES = 50;
export const MAX_UPDATE_BYTES = 2 * 1024 * 1024;
/** A request is sent once it holds this much. */
const BATCH_BYTES = 1024 * 1024;

export interface PushedNote {
  id: string;
  created_at: string;
  update?: string;
  deleted?: true;
}

export type PushResult =
  | { id: string; status: "stored"; version: number }
  | { id: string; status: "denied" }
  | { id: string; status: "gone" };

/** The part of a change that everyone in the note gets alike. */
export interface NoteStamp {
  id: string;
  version: number;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

export interface ChangedNote extends NoteStamp {
  role: Role;
  owner_name: string;
  is_shared: boolean;
}

export interface SyncApi {
  push(notes: PushedNote[]): Promise<{ results: PushResult[] }>;
  changes(
    since: number,
  ): Promise<{ cursor: number; has_more: boolean; notes: ChangedNote[] }>;
  pull(
    notes: { id: string; after: number }[],
  ): Promise<{ notes: { id: string; version: number; updates: string[] }[] }>;
}

export class NoteTooLongError extends Error {}

type Access = Pick<NoteRecord, "role" | "ownerName" | "isShared">;

/** A note on its way out, with the rows it is made of. */
interface Parcel {
  note: PushedNote;
  size: number;
  seqs: number[];
}

/**
 * Sends what the server is missing, then fetches what this device is missing.
 * Stopping halfway is safe, because receiving an update twice changes nothing.
 */
export async function syncNotes(db: NotesDatabase, api: SyncApi) {
  const hasTooLong = await sendPending(db, api);
  while (await receivePage(db, api));
  if (hasTooLong) throw new NoteTooLongError();
}

/** Enough while changes from elsewhere arrive by themselves. */
export async function sendNotes(db: NotesDatabase, api: SyncApi) {
  if (await sendPending(db, api)) throw new NoteTooLongError();
}

/** Takes in a single change. False when something before it is missing. */
export const receiveChange = (
  db: NotesDatabase,
  note: NoteStamp,
  update?: string,
) =>
  db.transaction("rw", db.notes, db.updates, async () => {
    const local = await db.notes.get(note.id);
    if (!local) return false;
    if (local.deletedAt || note.version <= local.version) return true;
    if (!update || note.version !== local.version + 1) return false;
    await receive(db, note, note.version, [update]);
    return true;
  });

async function sendPending(db: NotesDatabase, api: SyncApi) {
  const { parcels, hasTooLong } = await pack(db);
  for (const batch of batches(parcels)) await send(db, api, batch);
  return hasTooLong;
}

async function pack(db: NotesDatabase) {
  const parcels: Parcel[] = (await pendingDeletions(db).toArray()).map(
    ({ id, createdAt }) => ({
      note: { id, created_at: dateText(createdAt), deleted: true },
      size: 0,
      seqs: [],
    }),
  );
  let hasTooLong = false;

  for (const id of await pendingUpdates(db).uniqueKeys()) {
    const noteId = (id as unknown as [1, string])[1];
    const all = await db.updates.where({ noteId }).toArray();
    const rows = all.filter(({ pending }) => pending);
    const note = await db.notes.get(noteId);
    if (!note || rows.length === 0) continue;

    let update = Y.mergeUpdates(rows.map(({ data }) => data));
    if (update.length > MAX_UPDATE_BYTES) {
      // Leaves out text that was pasted and removed again.
      update = Y.encodeStateAsUpdate(docFrom(all));
    }
    if (update.length > MAX_UPDATE_BYTES) {
      hasTooLong = true;
      continue;
    }
    parcels.push({
      note: {
        id: noteId,
        created_at: dateText(note.createdAt),
        update: toBase64(update),
      },
      size: update.length,
      seqs: rows.map(({ seq }) => seq),
    });
  }
  return { parcels, hasTooLong };
}

const dateText = (time: number) => new Date(time).toISOString();

function* batches(parcels: Parcel[]) {
  let batch: Parcel[] = [];
  let size = 0;
  for (const parcel of parcels) {
    batch.push(parcel);
    size += parcel.size;
    if (batch.length === MAX_NOTES || size >= BATCH_BYTES) {
      yield batch;
      batch = [];
      size = 0;
    }
  }
  if (batch.length > 0) yield batch;
}

async function send(db: NotesDatabase, api: SyncApi, batch: Parcel[]) {
  const { results } = await api.push(batch.map(({ note }) => note));
  const seqs = new Map(batch.map(({ note, seqs }) => [note.id, seqs]));

  await db.transaction("rw", db.notes, db.updates, async () => {
    for (const result of results) {
      const { id } = result;
      if (result.status === "gone") {
        await eraseNote(db, id);
        continue;
      }
      if (result.status === "denied") {
        await moveEditsToCopy(db, id);
        continue;
      }
      await db.updates
        .where("seq")
        .anyOf(seqs.get(id) ?? [])
        .modify({ pending: undefined });
      // Any other number means there are updates in between to fetch first.
      const note = await db.notes.get(id);
      if (note && result.version === note.version + 1) {
        await db.notes.update(id, { version: result.version });
      }
    }
  });
}

/** For edits made before this device heard that the person may only read. */
async function moveEditsToCopy(db: NotesDatabase, id: string) {
  const note = await db.notes.get(id);
  if (!note) return;
  const rows = await db.updates.where({ noteId: id }).toArray();
  const edited = textOf(rows);
  const allowed = rows.filter(({ pending }) => !pending);
  await db.updates.bulkDelete(
    rows.filter(({ pending }) => pending).map(({ seq }) => seq),
  );
  await db.notes.update(id, { ...textOf(allowed), role: "viewer" });

  const doc = new Y.Doc();
  const title = `${edited.title || "Untitled"} (my copy)`;
  doc.getText("title").insert(0, title);
  doc.getText("content").insert(0, edited.content);
  const copyId = crypto.randomUUID();
  const now = Date.now();
  await db.updates.add({
    noteId: copyId,
    data: Y.encodeStateAsUpdate(doc),
    pending: 1,
  });
  await db.notes.add({
    id: copyId,
    title,
    content: edited.content,
    createdAt: now,
    updatedAt: now,
    version: 0,
    role: "owner",
  });
}

async function receivePage(db: NotesDatabase, api: SyncApi) {
  const since = (await db.meta.get("cursor"))?.value ?? 0;
  const page = await api.changes(since);
  const local = await db.notes.bulkGet(page.notes.map(({ id }) => id));

  let wanted: { id: string; after: number }[] = [];
  for (const [i, changed] of page.notes.entries()) {
    const { id, version, is_deleted } = changed;
    let note = local[i];
    if (is_deleted) {
      if (note && !note.deletedAt) await eraseNote(db, id);
      continue;
    }
    if (note?.deletePending) continue;
    if (note?.deletedAt) {
      // They left this note, and came back through a link.
      await db.notes.delete(id);
      note = undefined;
    }
    if (note) await db.notes.update(id, accessOf(changed));
    if (version > (note?.version ?? 0)) {
      wanted.push({ id, after: note?.version ?? 0 });
    }
  }

  const changed = new Map(page.notes.map((note) => [note.id, note]));
  while (wanted.length > 0) {
    // The server stops when a reply gets too big, so ask again for the rest.
    const { notes } = await api.pull(wanted.slice(0, MAX_NOTES));
    if (notes.length === 0) throw new Error("The server sent no notes");
    await db.transaction("rw", db.notes, db.updates, async () => {
      for (const { id, version, updates } of notes) {
        const note = changed.get(id)!;
        await receive(db, note, version, updates, accessOf(note));
      }
    });
    wanted = wanted.slice(notes.length);
  }

  await db.meta.put({ key: "cursor", value: page.cursor });
  return page.has_more;
}

const accessOf = ({ role, owner_name, is_shared }: ChangedNote): Access => ({
  role,
  ownerName: owner_name,
  isShared: is_shared,
});

async function receive(
  db: NotesDatabase,
  { id, created_at, updated_at }: NoteStamp,
  version: number,
  updates: string[],
  access?: Access,
) {
  const note = await db.notes.get(id);
  // No updates means it was deleted since, which the next page will say.
  if (note?.deletedAt || updates.length === 0) return;

  await db.updates.bulkAdd(
    updates.map((update) => ({ noteId: id, data: fromBase64(update) })),
  );
  const rows = await db.updates.where({ noteId: id }).toArray();
  if (rows.length > FOLD_AFTER) await foldRows(db, rows);
  await db.notes.put({
    role: "owner",
    ...note,
    ...access,
    id,
    ...textOf(rows),
    createdAt: Date.parse(created_at),
    updatedAt: Math.max(note?.updatedAt ?? 0, Date.parse(updated_at)),
    version,
  });
}
