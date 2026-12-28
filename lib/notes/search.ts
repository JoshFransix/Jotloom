import type { NoteRecord } from "./database";

type Tags = ReadonlyMap<string, string[]>;

export interface Piece {
  text: string;
  isMatch: boolean;
}

const EXCERPT_LENGTH = 140;
const BEFORE_MATCH = 30;

const wordsOf = (query: string) => [
  ...new Set(query.toLowerCase().split(/\s+/).filter(Boolean)),
];

/** Notes with every word in them. Words in the title count most, then tags. */
export function findNotes(notes: NoteRecord[], query: string, tags?: Tags) {
  const words = wordsOf(query);
  if (words.length === 0) return notes;

  const found: { note: NoteRecord; score: number }[] = [];
  for (const note of notes) {
    const title = note.title.toLowerCase();
    const labels = tags?.get(note.id) ?? [];
    let content: string | undefined;
    let score = 0;
    const hasAll = words.every((word) => {
      if (title.includes(word)) score += title.startsWith(word) ? 4 : 3;
      else if (labels.some((tag) => tag.includes(word))) score += 2;
      else return (content ??= note.content.toLowerCase()).includes(word);
      return true;
    });
    if (hasAll) found.push({ note, score });
  }
  // Sorting keeps the order of notes that match equally well.
  return found.sort((a, b) => b.score - a.score).map(({ note }) => note);
}

const patternFor = (query: string) => {
  const words = wordsOf(query)
    .sort((a, b) => b.length - a.length)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return words.length ? new RegExp(`(${words.join("|")})`, "giu") : null;
};

/** Cuts a text up, so the matches can be marked. */
export function mark(text: string, query: string): Piece[] {
  const pattern = patternFor(query);
  if (!pattern) return [{ text, isMatch: false }];
  return text
    .split(pattern)
    .map((piece, i) => ({ text: piece, isMatch: i % 2 === 1 }))
    .filter((piece) => piece.text);
}

/** The part of a text around the first match, on one line. */
export function excerpt(text: string, query: string) {
  const at = patternFor(query)?.exec(text)?.index ?? 0;
  const start = at > BEFORE_MATCH ? at - BEFORE_MATCH : 0;
  const part = text.slice(start, start + EXCERPT_LENGTH).replace(/\s+/g, " ");
  return (start > 0 ? "..." : "") + part.trim();
}
