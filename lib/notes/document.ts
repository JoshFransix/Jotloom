import { liveQuery, type Subscription } from "dexie";
import * as Y from "yjs";
import type { NotesDatabase, NoteUpdate } from "./database";
import { applyEdit } from "./text";

/** Opening a note with more changes than this folds them into one. */
export const FOLD_AFTER = 200;

const STORED = Symbol("stored");

export type SaveState = "saved" | "saving" | "failed";

interface Listeners {
  onChange: () => void;
  onSave: (state: SaveState) => void;
}

/**
 * A note being edited. Every change is written to the device straight away, and
 * changes from other tabs are merged in as they arrive.
 */
export class NoteDocument {
  private readonly doc = new Y.Doc();
  private readonly titleText = this.doc.getText("title");
  private readonly contentText = this.doc.getText("content");
  private lastSeq = 0;
  private pending = 0;
  private hasFailed = false;
  private subscription?: Subscription;

  private constructor(
    private readonly db: NotesDatabase,
    readonly id: string,
    private readonly listeners: Listeners,
  ) {}

  static async open(db: NotesDatabase, id: string, listeners: Listeners) {
    const note = new NoteDocument(db, id, listeners);
    await note.load();
    note.doc.on("update", (update: Uint8Array, origin: unknown) => {
      listeners.onChange();
      if (origin !== STORED) void note.save(update);
    });
    note.subscription = liveQuery(() => note.unseen()).subscribe((rows) =>
      note.receive(rows),
    );
    return note;
  }

  get title() {
    return this.titleText.toString();
  }
  set title(value: string) {
    applyEdit(this.titleText, value);
  }

  get content() {
    return this.contentText.toString();
  }
  set content(value: string) {
    applyEdit(this.contentText, value);
  }

  close() {
    this.subscription?.unsubscribe();
    this.doc.destroy();
  }

  private unseen() {
    return this.db.updates
      .where("seq")
      .above(this.lastSeq)
      .filter(({ noteId }) => noteId === this.id)
      .toArray();
  }

  private receive(rows: NoteUpdate[]) {
    for (const { seq, data } of rows) {
      Y.applyUpdate(this.doc, data, STORED);
      this.lastSeq = Math.max(this.lastSeq, seq);
    }
  }

  private load() {
    return this.db.transaction("rw", this.db.updates, async () => {
      const rows = await this.db.updates.where({ noteId: this.id }).toArray();
      this.receive(rows);
      if (rows.length <= FOLD_AFTER) return;

      await this.db.updates.bulkDelete(rows.map(({ seq }) => seq));
      // What the server already has must not be sent again.
      for (const pending of [undefined, 1] as const) {
        const group = rows.filter((row) => row.pending === pending);
        if (group.length === 0) continue;
        this.lastSeq = await this.db.updates.add({
          noteId: this.id,
          data: Y.mergeUpdates(group.map(({ data }) => data)),
          ...(pending && { pending }),
        });
      }
    });
  }

  private async save(update: Uint8Array) {
    this.pending++;
    this.listeners.onSave("saving");
    try {
      await this.write(update);
      this.hasFailed = false;
    } catch {
      this.hasFailed = true;
    }
    this.pending--;
    if (this.pending === 0) {
      this.listeners.onSave(this.hasFailed ? "failed" : "saved");
    }
  }

  private write(update: Uint8Array) {
    const { db, id } = this;
    return db.transaction("rw", db.notes, db.updates, async () => {
      const existing = await db.notes.get(id);
      if (existing?.deletedAt) return;

      // Another tab may have written since, and the list has to show both.
      this.receive(await this.unseen());
      // A failed write leaves a gap, which the full state fills again.
      const data = this.hasFailed ? Y.encodeStateAsUpdate(this.doc) : update;
      await db.updates.add({ noteId: id, data, pending: 1 });

      const now = Date.now();
      await db.notes.put({
        ...existing,
        id,
        title: this.title,
        content: this.content,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        version: existing?.version ?? 0,
      });
    });
  }
}
