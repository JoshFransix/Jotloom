import type { Text } from "yjs";

const isHighSurrogate = (code: number) => code >= 0xd800 && code <= 0xdbff;
const isLowSurrogate = (code: number) => code >= 0xdc00 && code <= 0xdfff;

/**
 * Turns what a field now says into the smallest edit. Replacing the whole text
 * instead would wipe out changes made on another device at the same time.
 */
export function applyEdit(text: Text, next: string) {
  const current = text.toString();
  if (current === next) return;

  const shorter = Math.min(current.length, next.length);
  let start = 0;
  while (start < shorter && current[start] === next[start]) start++;
  // Some characters take two units, which must never be split.
  if (start > 0 && isHighSurrogate(current.charCodeAt(start - 1))) start--;

  let end = 0;
  while (
    end < shorter - start &&
    current[current.length - 1 - end] === next[next.length - 1 - end]
  ) {
    end++;
  }
  if (end > 0 && isLowSurrogate(current.charCodeAt(current.length - end))) {
    end--;
  }

  const removed = current.length - end - start;
  const added = next.slice(start, next.length - end);
  text.doc!.transact(() => {
    if (removed > 0) text.delete(start, removed);
    if (added) text.insert(start, added);
  });
}
