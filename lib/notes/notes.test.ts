import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";
import { NotesDatabase, type NoteRecord } from "./database";
import { NoteDocument, type SaveState } from "./document";
import { FOLD_AFTER } from "./rows";
import { deleteNote, watchNotes } from "./store";
import { applyEdit } from "./text";

describe("applyEdit", () => {
  const textOf = (value: string) => {
    const text = new Y.Doc().getText();
    text.insert(0, value);
    return text;
  };

  it.each([
    ["", "a"],
    ["warp", "warp and weft"],
    ["warp and weft", "weft"],
    ["aaa", "aa"],
    ["abcabc", "abc"],
    ["loom", ""],
    ["\u{1F600}", "\u{1F601}"],
    ["a\u{1F600}b", "a\u{1FA00}b"],
  ])("turns %j into %j", (before, after) => {
    const text = textOf(before);
    applyEdit(text, after);
    expect(text.toString()).toBe(after);
    // Survives being encoded, which a split character would not.
    const copy = new Y.Doc();
    Y.applyUpdate(copy, Y.encodeStateAsUpdate(text.doc!));
    expect(copy.getText().toString()).toBe(after);
  });

  it("keeps an edit made elsewhere at the same time", () => {
    const here = textOf("milk, bread");
    const there = new Y.Doc();
    Y.applyUpdate(there, Y.encodeStateAsUpdate(here.doc!));
    applyEdit(here, "oat milk, bread");
    applyEdit(there.getText(), "milk, bread, eggs");
    Y.applyUpdate(here.doc!, Y.encodeStateAsUpdate(there));
    expect(here.toString()).toBe("oat milk, bread, eggs");
  });
});

describe("notes on the device", () => {
  let db: NotesDatabase;
  let otherTab: NotesDatabase;
  let docs: NoteDocument[];

  beforeEach(() => {
    const name = crypto.randomUUID();
    db = new NotesDatabase(name);
    otherTab = new NotesDatabase(name);
    docs = [];
  });
  afterEach(async () => {
    docs.forEach((doc) => doc.close());
    otherTab.close();
    await db.delete();
  });

  async function edit(database: NotesDatabase, id: string) {
    const states: SaveState[] = [];
    const doc = await NoteDocument.open(database, id, {
      onChange: () => {},
      onSave: (state) => states.push(state),
    });
    docs.push(doc);
    const saved = () =>
      vi.waitFor(() => expect(states.at(-1)).toBe("saved"), 5000);
    return { doc, states, saved };
  }

  it("stores nothing until something is written", async () => {
    await edit(db, "a");
    expect(await db.notes.count()).toBe(0);
    expect(await db.updates.count()).toBe(0);
  });

  it("finds everything again after closing", async () => {
    const { doc, saved } = await edit(db, "a");
    doc.title = "Loom";
    doc.content = "warp";
    doc.content = "warp and weft";
    await saved();

    const { doc: reopened } = await edit(otherTab, "a");
    expect([reopened.title, reopened.content]).toEqual([
      "Loom",
      "warp and weft",
    ]);
  });

  it("merges two tabs, in the editors and in the list", async () => {
    const first = await edit(db, "a");
    first.doc.content = "milk, bread";
    await first.saved();
    const second = await edit(otherTab, "a");

    first.doc.content = "oat milk, bread";
    second.doc.content = "milk, bread, eggs";
    const merged = "oat milk, bread, eggs";
    await vi.waitFor(async () => {
      expect(first.doc.content).toBe(merged);
      expect(second.doc.content).toBe(merged);
      expect((await db.notes.get("a"))?.content).toBe(merged);
    });
  });

  it("folds a long history without losing the text", async () => {
    const { doc, saved } = await edit(db, "a");
    for (let i = 0; i <= FOLD_AFTER; i++) doc.content += "x";
    await saved();
    expect(await db.updates.count()).toBe(FOLD_AFTER + 1);

    const { doc: reopened } = await edit(otherTab, "a");
    expect(await db.updates.count()).toBe(1);
    expect(reopened.content).toHaveLength(FOLD_AFTER + 1);
  });

  it("holds changes back while a word is being composed", async () => {
    const here = await edit(db, "a");
    here.doc.content = "milk";
    await here.saved();
    const there = await edit(otherTab, "a");

    here.doc.hold();
    there.doc.content = "milk, eggs";
    await there.saved();
    here.doc.content = "oat milk";
    await here.saved();
    expect(here.doc.content).toBe("oat milk");
    expect((await db.notes.get("a"))?.content).toBe("oat milk, eggs");

    await here.doc.release();
    expect(here.doc.content).toBe("oat milk, eggs");
    here.doc.content += "!";
    await vi.waitFor(() => expect(there.doc.content).toBe("oat milk, eggs!"));
  });

  it("only takes back what was typed here", async () => {
    const here = await edit(db, "a");
    const there = await edit(otherTab, "a");
    here.doc.content = "mine";
    await vi.waitFor(() => expect(there.doc.content).toBe("mine"));
    there.doc.content = "mine, theirs";
    await vi.waitFor(() => expect(here.doc.content).toBe("mine, theirs"));

    here.doc.undo();
    expect(here.doc.content).toBe(", theirs");
    here.doc.redo();
    expect(here.doc.content).toBe("mine, theirs");
    await vi.waitFor(() => expect(there.doc.content).toBe("mine, theirs"));
  });

  it("keeps a caret next to its text", async () => {
    const here = await edit(db, "a");
    here.doc.content = "warp weft";
    await here.saved();
    const there = await edit(otherTab, "a");
    const caret = here.doc.anchorAt("content", 4);
    there.doc.content = "the warp weft";
    there.doc.content = "the warp, weft";
    await vi.waitFor(() => expect(here.doc.content).toBe("the warp, weft"));
    expect(here.doc.indexOf("content", caret)).toBe(8);
    expect(here.doc.indexOf("title", caret)).toBeNull();
  });

  it("does not bring a deleted note back", async () => {
    const { doc, saved } = await edit(db, "a");
    doc.content = "secret";
    await saved();
    await deleteNote(otherTab, "a");
    doc.content = "secret again";
    await saved();
    expect(await db.updates.count()).toBe(0);
    expect(await db.notes.get("a")).toMatchObject({
      content: "",
      deletedAt: expect.any(Number),
    });
  });

  it("reports a failed save and recovers the gap", async () => {
    const { doc, states, saved } = await edit(db, "a");
    const add = vi
      .spyOn(db.updates, "add")
      .mockRejectedValueOnce(new Error("Disk full"));
    doc.content = "lost";
    await vi.waitFor(() => expect(states.at(-1)).toBe("failed"));
    add.mockRestore();
    doc.content = "lost and found";
    await saved();
    const { doc: reopened } = await edit(otherTab, "a");
    expect(reopened.content).toBe("lost and found");
  });

  it("lists the last edited first and hides deleted notes", async () => {
    let list: NoteRecord[] = [];
    const subscription = watchNotes(db).subscribe((notes) => (list = notes));
    const add = (id: string, updatedAt: number) =>
      db.notes.add({
        id,
        title: id,
        content: "",
        createdAt: 0,
        updatedAt,
        version: 0,
        role: "owner",
      });
    await add("old", 1);
    await add("new", 2);
    await vi.waitFor(() =>
      expect(list.map(({ id }) => id)).toEqual(["new", "old"]),
    );
    await deleteNote(db, "new");
    await vi.waitFor(() => expect(list.map(({ id }) => id)).toEqual(["old"]));
    subscription.unsubscribe();
  });
});
