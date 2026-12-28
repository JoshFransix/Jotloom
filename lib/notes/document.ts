import { liveQuery, type Subscription } from "dexie";
import * as Y from "yjs";
import type { NotesDatabase, NoteUpdate } from "./database";
import { FOLD_AFTER, foldRows, textOf } from "./rows";
import { applyEdit } from "./text";

const STORED = Symbol("stored");

export type SaveState = "saved" | "saving" | "failed";
export type Field = "title" | "content";

/** A place in a field that moves along when text before it changes. */
export type Anchor = Y.RelativePosition;

interface Listeners {
  /** Wraps every change to the fields that is not typing. It may do nothing. */
  onMerge?: (merge: () => void) => void;
  onChange: () => void;
  onSave: (state: SaveState) => void;
}

/**
 * A note being edited. Every change is written to the device straight away, and
 * changes from elsewhere are merged in as they arrive.
 */
export class NoteDocument {
  private readonly doc = new Y.Doc();
  private readonly texts: Record<Field, Y.Text> = {
    title: this.doc.getText("title"),
    content: this.doc.getText("content"),
  };
  /** Only takes back what was typed here. */
  private readonly history = new Y.UndoManager(Object.values(this.texts));
  private lastSeq = 0;
  private pending = 0;
  private hasFailed = false;
  private isHeld = false;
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
    return this.texts.title.toString();
  }
  set title(value: string) {
    applyEdit(this.texts.title, value);
  }

  get content() {
    return this.texts.content.toString();
  }
  set content(value: string) {
    applyEdit(this.texts.content, value);
  }

  /** For documents that hold more than text. */
  map<T>(name: string) {
    return this.doc.getMap<T>(name);
  }

  /** Saves several changes as one. */
  together(change: () => void) {
    this.doc.transact(change);
  }

  undo() {
    this.merge(() => this.history.undo());
  }

  redo() {
    this.merge(() => this.history.redo());
  }

  anchorAt(field: Field, index: number): Anchor {
    // Tied to the character before it, so text others add there comes after.
    return Y.createRelativePositionFromTypeIndex(this.texts[field], index, -1);
  }

  /** Null for text that has not arrived here yet. */
  indexOf(field: Field, anchor: Anchor) {
    const place = Y.createAbsolutePositionFromRelativePosition(
      anchor,
      this.doc,
    );
    return place?.type === this.texts[field] ? place.index : null;
  }

  /**
   * Keeps changes from elsewhere out of the fields for now. Replacing the text
   * would interrupt a keyboard that is still composing a word.
   */
  hold() {
    this.isHeld = true;
  }

  async release() {
    this.isHeld = false;
    this.receive(await this.unseen());
  }

  close() {
    this.subscription?.unsubscribe();
    this.history.destroy();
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
    if (this.isHeld || rows.length === 0) return;
    this.merge(() => {
      for (const { seq, data } of rows) {
        Y.applyUpdate(this.doc, data, STORED);
        this.lastSeq = Math.max(this.lastSeq, seq);
      }
    });
  }

  private merge(change: () => void) {
    if (this.listeners.onMerge) this.listeners.onMerge(change);
    else change();
  }

  private load() {
    return this.db.transaction("rw", this.db.updates, async () => {
      const rows = await this.db.updates.where({ noteId: this.id }).toArray();
      this.receive(rows);
      if (rows.length > FOLD_AFTER) {
        this.lastSeq = await foldRows(this.db, rows);
      }
    });
  }

  private async save(update: Uint8Array) {
    this.pending++;
    this.listeners.onSave("saving");
    try {
      // Everything up to its own row was read in the same transaction.
      this.lastSeq = Math.max(this.lastSeq, await this.write(update));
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
      if (existing?.deletedAt || existing?.role === "viewer") return 0;

      const isHeld = this.isHeld;
      // Something may have arrived since, and the list has to show both.
      this.receive(await this.unseen());
      // A failed write leaves a gap, which the full state fills again.
      const data = this.hasFailed ? Y.encodeStateAsUpdate(this.doc) : update;
      const seq = await db.updates.add({ noteId: id, data, pending: 1 });

      const now = Date.now();
      await db.notes.put({
        ...existing,
        id,
        ...(await this.textForList()),
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        version: existing?.version ?? 0,
        role: existing?.role ?? "owner",
      });
      return isHeld ? 0 : seq;
    });
  }

  private async textForList(): Promise<Record<Field, string>> {
    if (!this.isHeld) return { title: this.title, content: this.content };
    return textOf(await this.db.updates.where({ noteId: this.id }).toArray());
  }
}
