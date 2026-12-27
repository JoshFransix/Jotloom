const CHUNK = 0x8000;

export function toBase64(bytes: Uint8Array) {
  let binary = "";
  // Passing every byte at once would overflow the call stack.
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

export const fromBase64 = (text: string) =>
  Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
