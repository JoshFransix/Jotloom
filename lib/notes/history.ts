import * as Y from "yjs";
import { fromBase64 } from "./base64";
import type { Field } from "./document";

/** What was written in one go, as the server sends it. */
export interface Edit {
  id: number;
  ended_at: string;
  authors: { id: string; name: string }[];
  update: string;
}

export interface Piece {
  text: string;
  kind: "same" | "added" | "removed";
}

/** The note as an edit left it. */
export interface Version extends Record<Field, string> {
  id: number;
  time: number;
  authors: Edit["authors"];
  changes: Record<Field, Piece[]>;
  /** Words in the text. */
  added: number;
  removed: number;
}

const FIELDS: Field[] = ["title", "content"];

function piecesOf(before: string, delta: Y.YTextEvent["delta"]): Piece[] {
  const pieces: Piece[] = [];
  let at = 0;
  const take = (length: number, kind: Piece["kind"]) => {
    pieces.push({ text: before.slice(at, at + length), kind });
    at += length;
  };
  for (const { retain, insert, delete: removed } of delta) {
    if (retain) take(retain, "same");
    if (removed) take(removed, "removed");
    if (typeof insert === "string")
      pieces.push({ text: insert, kind: "added" });
  }
  take(before.length - at, "same");
  return pieces.filter(({ text }) => text);
}

const countWords = (pieces: Piece[], kind: Piece["kind"]) =>
  pieces
    .filter((piece) => piece.kind === kind)
    .reduce((sum, { text }) => sum + (text.match(/\S+/g)?.length ?? 0), 0);

/** Replays the edits, which have to start with the first. Newest comes first. */
export function versionsOf(edits: Edit[]): Version[] {
  const doc = new Y.Doc();
  const versions: Version[] = [];
  const now: Record<Field, string> = { title: "", content: "" };
  let changes: Record<Field, Piece[]>;
  for (const field of FIELDS) {
    doc.getText(field).observe(({ delta }) => {
      changes[field] = piecesOf(now[field], delta);
    });
  }

  for (const { id, ended_at, authors, update } of edits) {
    const before = { ...now };
    changes = {
      title: piecesOf(now.title, []),
      content: piecesOf(now.content, []),
    };
    Y.applyUpdate(doc, fromBase64(update));
    for (const field of FIELDS) now[field] = doc.getText(field).toString();
    // Typing something and deleting it again leaves nothing to see.
    if (now.title === before.title && now.content === before.content) continue;
    versions.push({
      ...now,
      id,
      time: Date.parse(ended_at),
      authors,
      changes,
      added: countWords(changes.content, "added"),
      removed: countWords(changes.content, "removed"),
    });
  }
  doc.destroy();
  return versions.reverse();
}

export const authorsOf = ({ authors }: Version, myId?: string) =>
  authors
    .map(({ id, name }) => (id === myId ? "You" : name || "Someone"))
    .join(", ");
