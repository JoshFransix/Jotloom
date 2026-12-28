import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { fromBase64, toBase64 } from "./base64";
import { NotesDatabase } from "./database";
import { NoteDocument } from "./document";
import { FOLD_AFTER } from "./rows";
import { countPending, deleteNote } from "./store";
import {
  MAX_UPDATE_BYTES,
  NoteTooLongError,
  type PushedNote,
  receiveChange,
  type SyncApi,
  syncNotes,
} from "./sync";
import { POLL_MS, SyncLoop } from "./sync-loop";

/** Keeps the same promises as the real one, in memory. */
class FakeServer implements SyncApi {
  private readonly notes = new Map<
    string,
    { updates: string[]; seq: number; isDeleted: boolean; createdAt: string }
  >();
  private seq = 0;
  readonly pageSize = 2;

  push = vi.fn(async (pushed: PushedNote[]) => ({
    results: pushed.map(({ id, created_at, update, deleted }) => {
      const note = this.notes.get(id);
      if (deleted || note?.isDeleted) {
        if (note && !note.isDeleted) {
          Object.assign(note, { updates: [], isDeleted: true });
          note.seq = ++this.seq;
        }
        return { id, status: "gone" as const };
      }
      const updates = [...(note?.updates ?? []), update!];
      this.notes.set(id, {
        updates,
        seq: ++this.seq,
        isDeleted: false,
        createdAt: note?.createdAt ?? created_at,
      });
      return { id, status: "stored" as const, version: updates.length };
    }),
  }));

  changes = vi.fn(async (since: number) => {
    const notes = [...this.notes]
      .filter(([, { seq }]) => seq > since)
      .sort(([, a], [, b]) => a.seq - b.seq)
      .slice(0, this.pageSize);
    return {
      cursor: notes.at(-1)?.[1].seq ?? since,
      has_more: notes.length === this.pageSize,
      notes: notes.map(([id, { updates, isDeleted, createdAt }]) => ({
        id,
        version: updates.length,
        created_at: createdAt,
        updated_at: createdAt,
        is_deleted: isDeleted,
      })),
    };
  });

  /** One note at a time, as if every reply were full. */
  pull = vi.fn(async (wanted: { id: string; after: number }[]) => {
    const { id, after } = wanted[0]!;
    const { updates } = this.notes.get(id)!;
    return {
      notes: [{ id, version: updates.length, updates: updates.slice(after) }],
    };
  });
}

describe("syncNotes", () => {
  let server: FakeServer;
  let phone: NotesDatabase;
  let laptop: NotesDatabase;
  const docs: NoteDocument[] = [];

  beforeEach(() => {
    server = new FakeServer();
    phone = new NotesDatabase(crypto.randomUUID());
    laptop = new NotesDatabase(crypto.randomUUID());
  });
  afterEach(async () => {
    docs.splice(0).forEach((doc) => doc.close());
    await Promise.all([phone.delete(), laptop.delete()]);
  });

  async function open(db: NotesDatabase, id: string) {
    let isSaved = true;
    const doc = await NoteDocument.open(db, id, {
      onChange: () => {},
      onSave: (state) => (isSaved = state === "saved"),
    });
    docs.push(doc);
    const write = async (content: string) => {
      doc.content = content;
      await vi.waitFor(() => expect(isSaved).toBe(true), 5000);
    };
    return { doc, write };
  }
  const contentOf = async (db: NotesDatabase, id: string) =>
    (await db.notes.get(id))?.content;

  it("brings a note to another device", async () => {
    const { doc, write } = await open(phone, "a");
    doc.title = "Loom";
    await write("warp");
    await syncNotes(phone, server);
    await syncNotes(laptop, server);
    const [here, there] = await Promise.all([
      phone.notes.get("a"),
      laptop.notes.get("a"),
    ]);
    expect(there).toMatchObject({ title: "Loom", content: "warp", version: 1 });
    expect(there?.createdAt).toBe(here?.createdAt);
    expect(await countPending(phone)).toBe(0);
  });

  it("merges edits made on both while offline", async () => {
    const here = await open(phone, "a");
    await here.write("milk, bread");
    await syncNotes(phone, server);
    await syncNotes(laptop, server);

    const there = await open(laptop, "a");
    await here.write("oat milk, bread");
    await there.write("milk, bread, eggs");
    await syncNotes(phone, server);
    await syncNotes(laptop, server);
    await syncNotes(phone, server);

    const merged = "oat milk, bread, eggs";
    expect(await contentOf(phone, "a")).toBe(merged);
    expect(await contentOf(laptop, "a")).toBe(merged);
    await vi.waitFor(() => expect(here.doc.content).toBe(merged));
  });

  it("does nothing more once everything is synced", async () => {
    await (await open(phone, "a")).write("x");
    await syncNotes(phone, server);
    const rows = await phone.updates.count();
    await syncNotes(phone, server);
    expect(server.push).toHaveBeenCalledTimes(1);
    expect(server.pull).not.toHaveBeenCalled();
    expect(await phone.updates.count()).toBe(rows);
  });

  it("sends again when the reply got lost", async () => {
    const { write } = await open(phone, "a");
    await write("once");
    const push = server.push.getMockImplementation()!;
    server.push.mockImplementationOnce(async (notes) => {
      await push(notes);
      throw new TypeError("Failed to fetch");
    });
    await expect(syncNotes(phone, server)).rejects.toThrow(TypeError);
    expect(await countPending(phone)).toBe(1);
    await syncNotes(phone, server);
    await syncNotes(laptop, server);
    expect(await countPending(phone)).toBe(0);
    expect(await contentOf(laptop, "a")).toBe("once");
  });

  it("keeps an edit made while sending for the next time", async () => {
    const { write } = await open(phone, "a");
    await write("one");
    const push = server.push.getMockImplementation()!;
    server.push.mockImplementationOnce(async (notes) => {
      await write("one two");
      return push(notes);
    });
    await syncNotes(phone, server);
    expect(await countPending(phone)).toBe(1);
    await syncNotes(phone, server);
    await syncNotes(laptop, server);
    expect(await contentOf(laptop, "a")).toBe("one two");
  });

  it("fetches many notes over several pages and replies", async () => {
    const ids = ["a", "b", "c", "d", "e"];
    for (const id of ids) await (await open(phone, id)).write(id);
    await syncNotes(phone, server);
    await syncNotes(laptop, server);
    expect(await laptop.notes.orderBy("id").primaryKeys()).toEqual(ids);
  });

  it("deletes everywhere, even over an unsent edit", async () => {
    await (await open(phone, "a")).write("secret");
    await syncNotes(phone, server);
    await syncNotes(laptop, server);
    await (await open(laptop, "a")).write("secret, edited");
    await deleteNote(phone, "a");
    expect(await countPending(phone)).toBe(1);
    await syncNotes(phone, server);
    await syncNotes(laptop, server);
    for (const db of [phone, laptop]) {
      expect(await countPending(db)).toBe(0);
      expect(await db.updates.count()).toBe(0);
      expect(await db.notes.get("a")).toMatchObject({
        content: "",
        deletedAt: expect.any(Number),
      });
    }
  });

  it("folds sent and unsent changes apart", async () => {
    const { doc, write } = await open(phone, "a");
    for (let i = 0; i < FOLD_AFTER; i++) doc.content += "x";
    await write(doc.content);
    await syncNotes(phone, server);
    await write(doc.content + "y");
    const { doc: reopened } = await open(phone, "a");
    expect(reopened.content).toBe(doc.content);
    const rows = await phone.updates.toArray();
    expect(rows.map(({ pending }) => pending)).toEqual([undefined, 1]);
    await syncNotes(phone, server);
    await syncNotes(laptop, server);
    expect(await contentOf(laptop, "a")).toBe(doc.content);
  });

  it("syncs the rest when one note is too long", async () => {
    const long = await open(phone, "long");
    await long.write("x".repeat(MAX_UPDATE_BYTES + 1));
    await (await open(phone, "short")).write("fine");
    await expect(syncNotes(phone, server)).rejects.toThrow(NoteTooLongError);
    await syncNotes(laptop, server);
    expect(await laptop.notes.toCollection().primaryKeys()).toEqual(["short"]);

    await long.write("shorter");
    await syncNotes(phone, server);
    await syncNotes(laptop, server);
    expect(await contentOf(laptop, "long")).toBe("shorter");
  });

  it("takes in live changes in order, once, and notices gaps", async () => {
    const { write } = await open(phone, "a");
    for (const text of ["one", "one two", "one two three"]) {
      await write(text);
      await syncNotes(phone, server);
    }
    const [note] = (await server.changes(0)).notes;
    const { updates } = (await server.pull([{ id: "a", after: 0 }])).notes[0]!;
    const take = (version: number, update = updates[version - 1]) =>
      receiveChange(laptop, { ...note!, version }, update);

    expect(await take(1)).toBe(true);
    expect(await take(1)).toBe(true);
    expect(await laptop.updates.count()).toBe(1);
    expect(await take(3)).toBe(false);
    expect(await contentOf(laptop, "a")).toBe("one");
    expect(await take(2)).toBe(true);
    expect(await receiveChange(laptop, { ...note!, version: 3 })).toBe(false);
    expect(await take(3)).toBe(true);
    expect(await contentOf(laptop, "a")).toBe("one two three");

    await deleteNote(laptop, "a");
    expect(await take(4, updates[0])).toBe(true);
    expect(await laptop.updates.count()).toBe(0);
  });

  it("sends notes that were on the device before sync existed", async () => {
    const name = crypto.randomUUID();
    const old = new Dexie(name);
    old.version(1).stores({
      notes: "id, createdAt",
      updates: "++seq, noteId",
    });
    const doc = new Y.Doc();
    doc.getText("content").insert(0, "early");
    const times = { createdAt: 1, updatedAt: 1 };
    await old
      .table("notes")
      .add({ id: "a", title: "", content: "early", ...times });
    await old
      .table("updates")
      .add({ noteId: "a", data: Y.encodeStateAsUpdate(doc) });
    old.close();

    const upgraded = new NotesDatabase(name);
    await syncNotes(upgraded, server);
    await syncNotes(laptop, server);
    expect(await contentOf(laptop, "a")).toBe("early");
    await upgraded.delete();
  });
});

describe("base64", () => {
  it("survives a round trip of any size", () => {
    const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => i % 256);
    expect(fromBase64(toBase64(bytes))).toEqual(bytes);
    expect(toBase64(bytes)).toBe(Buffer.from(bytes).toString("base64"));
  });
});

describe("SyncLoop", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const setUp = () => {
    const task = vi.fn(async () => {});
    const onDone = vi.fn();
    return { task, onDone, loop: new SyncLoop(task, onDone) };
  };

  it("gathers a burst of edits into one run", async () => {
    const { task, loop } = setUp();
    await loop.now();
    for (let i = 0; i < 5; i++) {
      loop.soon();
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(task).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(task).toHaveBeenCalledTimes(3);
  });

  it("runs again for whoever asked during a run", async () => {
    const { task, loop } = setUp();
    let finish = () => {};
    task.mockImplementationOnce(() => new Promise((done) => (finish = done)));
    void loop.now();
    const [second, third] = [loop.now(), loop.now()];
    finish();
    await Promise.all([second, third]);
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("backs off while failing, then recovers", async () => {
    const { task, onDone, loop } = setUp();
    const error = new Error("Down");
    task.mockRejectedValue(error);
    await loop.now();
    expect(onDone).toHaveBeenLastCalledWith(error);
    loop.soon();
    await vi.advanceTimersByTimeAsync(1999);
    expect(task).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(task).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(3999);
    expect(task).toHaveBeenCalledTimes(2);

    task.mockResolvedValue();
    await loop.now();
    expect(onDone).toHaveBeenLastCalledWith();
    loop.soon();
    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(4);
  });

  it("stops for good", async () => {
    const { task, loop } = setUp();
    await loop.now();
    await loop.stop();
    loop.soon();
    await loop.now();
    await vi.advanceTimersByTimeAsync(POLL_MS * 2);
    expect(task).toHaveBeenCalledTimes(1);
  });
});
