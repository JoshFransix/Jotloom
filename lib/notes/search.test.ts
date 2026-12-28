import { describe, expect, it } from "vitest";
import type { NoteRecord } from "./database";
import { excerpt, findNotes, mark } from "./search";

const note = (id: string, title: string, content = ""): NoteRecord => ({
  id,
  title,
  content,
  createdAt: 0,
  updatedAt: 0,
  version: 1,
  role: "owner",
});
const idsOf = (notes: NoteRecord[]) => notes.map(({ id }) => id);

describe("search", () => {
  const notes = [
    note("a", "Shopping", "milk and bread for the trip"),
    note("b", "Our trip", "tickets"),
    note("c", "Trip to Lisbon", "pack light"),
    note("d", "Museum", "opens at ten"),
  ];
  const tags = new Map([["d", ["trip"]]]);

  it("puts titles first, then tags, then text", () => {
    expect(idsOf(findNotes(notes, " TRIP ", tags))).toEqual([
      "c",
      "b",
      "d",
      "a",
    ]);
  });

  it("wants every word, wherever it is", () => {
    expect(idsOf(findNotes(notes, "light lisbon"))).toEqual(["c"]);
    expect(findNotes(notes, "light bread")).toEqual([]);
    expect(findNotes(notes, "  ")).toBe(notes);
  });

  it("marks matches and takes symbols literally", () => {
    expect(mark("Cost (EUR)", "(eur")).toEqual([
      { text: "Cost ", isMatch: false },
      { text: "(EUR", isMatch: true },
      { text: ")", isMatch: false },
    ]);
    expect(mark("plain", "")).toEqual([{ text: "plain", isMatch: false }]);
  });

  it("shows the text around a match", () => {
    const text = `${"word ".repeat(40)}\n\nneedle here`;
    expect(excerpt(text, "needle")).toMatch(/^\.\.\..*word needle here$/);
    expect(excerpt("short\ntext", "nothing")).toBe("short text");
  });

  it("stays quick with thousands of notes", () => {
    const many = Array.from({ length: 5000 }, (_, i) =>
      note(String(i), `Note ${i}`, "Some words to look through. ".repeat(70)),
    );
    const start = performance.now();
    expect(findNotes(many, "missing")).toEqual([]);
    expect(performance.now() - start).toBeLessThan(500);
  });
});
