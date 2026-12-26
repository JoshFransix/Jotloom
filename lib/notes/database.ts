import Dexie, { type EntityTable } from "dexie";

/** What the list shows. Everything in it can be rebuilt from the updates. */
export interface NoteRecord {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  /** Deleted notes leave a marker, so other devices can learn about it. */
  deletedAt?: number;
}

/** One change to a note, in Yjs format. A note is all of its changes together. */
export interface NoteUpdate {
  seq: number;
  noteId: string;
  data: Uint8Array;
}

export class NotesDatabase extends Dexie {
  notes!: EntityTable<NoteRecord, "id">;
  updates!: EntityTable<NoteUpdate, "seq">;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      notes: "id, createdAt",
      updates: "++seq, noteId",
    });
  }
}
