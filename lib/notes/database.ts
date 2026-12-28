import Dexie, { type EntityTable } from "dexie";

export type Role = "owner" | "editor" | "viewer";

/** What the list shows. Everything in it can be rebuilt from the updates. */
export interface NoteRecord {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt: number;
  /** The last server version whose updates are all on this device. */
  version: number;
  role: Role;
  ownerName?: string;
  /** More than one person can open it. */
  isShared?: boolean;
  /** Deleted notes leave a marker, so other devices can learn about it. */
  deletedAt?: number;
  /** Set until the server knows about the deletion. */
  deletePending?: 1;
}

/** One change to a note, in Yjs format. A note is all of its changes together. */
export interface NoteUpdate {
  seq: number;
  noteId: string;
  data: Uint8Array;
  /** Set until the server has it. */
  pending?: 1;
}

export interface Meta {
  key: "cursor";
  value: number;
}

export class NotesDatabase extends Dexie {
  notes!: EntityTable<NoteRecord, "id">;
  updates!: EntityTable<NoteUpdate, "seq">;
  meta!: EntityTable<Meta, "key">;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      notes: "id, createdAt",
      updates: "++seq, noteId",
    });
    this.version(2)
      .stores({
        notes: "id, createdAt, deletePending",
        updates: "++seq, noteId, [pending+noteId]",
        meta: "key",
      })
      .upgrade(async (tx) => {
        await tx.table<NoteUpdate>("updates").toCollection().modify({
          pending: 1,
        });
        await tx
          .table<NoteRecord>("notes")
          .toCollection()
          .modify((note) => {
            note.version = 0;
            if (note.deletedAt) note.deletePending = 1;
          });
      });

    this.version(3).upgrade((tx) =>
      tx.table<NoteRecord>("notes").toCollection().modify({ role: "owner" }),
    );

    // Logging out in another tab removes the database. Without this, the next
    // query here would create it again.
    this.on("versionchange", ({ newVersion }) => {
      if (newVersion === null) this.close();
    });
  }
}
