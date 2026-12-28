import type { Peer } from "./live";

const COLORS = ["#fbbf24", "#f472b6", "#a3e635", "#c4b5fd", "#fb923c"];

/** The same for everyone who sees them, without having to agree on it. */
export function colorOf({ id }: Peer) {
  let sum = 0;
  for (const character of id) sum = (sum * 31 + character.charCodeAt(0)) >>> 0;
  return COLORS[sum % COLORS.length]!;
}

export const nameOf = ({ name, user_id }: Peer, myId?: string) =>
  user_id === myId ? "You, elsewhere" : name;
