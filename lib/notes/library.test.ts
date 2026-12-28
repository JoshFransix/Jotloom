import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotesDatabase } from "./database";
import { cleanTag, Library, type Shelves } from "./library";
import { countPending } from "./store";

describe("Library", () => {
  let db: NotesDatabase;
  const opened: Library[] = [];

  beforeEach(() => (db = new NotesDatabase(crypto.randomUUID())));
  afterEach(async () => {
    opened.splice(0).forEach((library) => library.close());
    await db.delete();
  });

  async function open(from = db) {
    const seen: { shelves?: Shelves } = {};
    const library = await Library.open(from, "me", (shelves) => {
      seen.shelves = shelves;
    });
    opened.push(library);
    return { library, seen };
  }
  const amber = { name: "Home", color: "#fbbf24" };

  it("remembers folders and tags", async () => {
    const { library, seen } = await open();
    const home = library.addFolder(amber);
    library.addFolder({ name: "Archive", color: "#2fc7de" });
    library.move("a", home);
    library.addTag("a", " #Travel ");
    library.addTag("a", "books");
    library.addTag("a", "  ");
    expect(seen.shelves?.folders.map(({ name }) => name)).toEqual([
      "Archive",
      "Home",
    ]);

    await vi.waitFor(async () => expect(await db.updates.count()).toBe(5));
    expect(await countPending(db)).toBe(1);
    const { seen: later } = await open();
    expect(later.shelves?.folderOf.get("a")).toMatchObject(amber);
    expect(later.shelves?.tagsOf.get("a")).toEqual(["books", "travel"]);
  });

  it("keeps notes when their folder goes", async () => {
    const { library, seen } = await open();
    const home = library.addFolder(amber);
    library.move("a", home);
    library.changeFolder(home, { ...amber, name: "House" });
    expect(seen.shelves?.folderOf.get("a")?.name).toBe("House");
    library.removeFolder(home);
    library.changeFolder(home, amber);
    expect(seen.shelves?.folders).toEqual([]);
    expect(seen.shelves?.folderOf.size).toBe(0);
  });

  it("forgets a note without touching the others", async () => {
    const { library, seen } = await open();
    const home = library.addFolder(amber);
    for (const id of ["a", "b"]) {
      library.move(id, home);
      library.addTag(id, "two words");
    }
    library.forget("a");
    library.removeTag("b", "other");
    expect([...seen.shelves!.folderOf.keys()]).toEqual(["b"]);
    expect([...seen.shelves!.tagsOf]).toEqual([["b", ["two words"]]]);
  });

  it("merges what two devices did", async () => {
    const other = new NotesDatabase(crypto.randomUUID());
    const here = await open();
    const there = await open(other);
    here.library.addTag("a", "one");
    here.library.move("a", here.library.addFolder(amber));
    there.library.addTag("a", "two");
    await vi.waitFor(async () => expect(await db.updates.count()).toBe(3));
    const rows = await db.updates.toArray();
    await other.updates.bulkAdd(
      rows.map(({ data }) => ({ noteId: "me", data })),
    );
    await vi.waitFor(() =>
      expect(there.seen.shelves?.tagsOf.get("a")).toEqual(["one", "two"]),
    );
    expect(there.seen.shelves?.folderOf.get("a")?.name).toBe("Home");
    there.library.close();
    opened.splice(1, 1);
    await other.delete();
  });

  it("tidies up tags", () => {
    expect(cleanTag("  ##  Two   Words ")).toBe("two words");
    expect(cleanTag("x".repeat(50))).toHaveLength(30);
  });
});
