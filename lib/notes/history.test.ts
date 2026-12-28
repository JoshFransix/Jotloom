import { describe, expect, it } from "vitest";
import * as Y from "yjs";
import { toBase64 } from "./base64";
import { authorsOf, type Edit, versionsOf } from "./history";
import { applyEdit } from "./text";

const ada = { id: "a", name: "Ada" };

function write() {
  const doc = new Y.Doc();
  const edits: Edit[] = [];
  let before = Y.encodeStateVector(doc);
  return {
    edits,
    edit(...texts: { title?: string; content?: string }[]) {
      for (const { title, content } of texts) {
        if (title !== undefined) applyEdit(doc.getText("title"), title);
        if (content !== undefined) applyEdit(doc.getText("content"), content);
      }
      edits.push({
        id: edits.length + 1,
        ended_at: new Date(edits.length).toISOString(),
        authors: [ada],
        update: toBase64(Y.encodeStateAsUpdate(doc, before)),
      });
      before = Y.encodeStateVector(doc);
    },
  };
}

describe("history", () => {
  it("shows what each edit added and removed", () => {
    const { edits, edit } = write();
    edit({ title: "Trip", content: "Pack the big bag" });
    edit({ content: "Pack the bag and go" });
    const [latest, first] = versionsOf(edits);
    expect(first).toMatchObject({
      id: 1,
      title: "Trip",
      content: "Pack the big bag",
      added: 4,
      removed: 0,
    });
    expect(latest!.content).toBe("Pack the bag and go");
    expect(latest!.changes.title).toEqual([{ text: "Trip", kind: "same" }]);
    const without = (kind: string) =>
      latest!.changes.content
        .filter((piece) => piece.kind !== kind)
        .map(({ text }) => text)
        .join("");
    expect(without("added")).toBe("Pack the big bag");
    expect(without("removed")).toBe("Pack the bag and go");
  });

  it("keeps separate changes in one edit apart", () => {
    const { edits, edit } = write();
    edit({ content: "one two three four" });
    edit({ content: "one three four" }, { content: "one three four five" });
    const [latest] = versionsOf(edits);
    expect(latest!.changes.content).toEqual([
      { text: "one t", kind: "same" },
      { text: "wo t", kind: "removed" },
      { text: "hree four", kind: "same" },
      { text: " five", kind: "added" },
    ]);
    expect(latest).toMatchObject({ added: 1, removed: 2 });
  });

  it("leaves out edits that changed nothing", () => {
    const { edits, edit } = write();
    edit({ content: "one" });
    edit({ content: "one two" }, { content: "one" });
    edit({ title: "Named" });
    expect(versionsOf(edits).map(({ id }) => id)).toEqual([3, 1]);
  });

  it("names the people who wrote", () => {
    const { edits, edit } = write();
    edit({ content: "one" });
    const [version] = versionsOf(edits);
    version!.authors.push({ id: "b", name: "Bob" }, { id: "c", name: "" });
    expect(authorsOf(version!, "a")).toBe("You, Bob, Someone");
  });
});
