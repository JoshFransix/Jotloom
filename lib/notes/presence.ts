import type { LiveConnection, LiveMessage, Peer } from "./live";

/** Where someone is in a text, in a form that survives edits around it. */
export interface Cursor {
  start: unknown;
  end: unknown;
}

export interface PresentPeer extends Peer {
  /** Null while they are not in the text. */
  cursor: Cursor | null;
}

const REPEAT_MS = 20_000;
/** Longer than two repeats, for tabs that vanished without a word. */
const GONE_MS = 50_000;
const THROTTLE_MS = 100;

const isCursor = (value: unknown): value is Cursor =>
  typeof value === "object" &&
  value !== null &&
  "start" in value &&
  "end" in value;

/** Who else has a note open, and where they are in it. */
export class Presence {
  private readonly peers = new Map<string, PresentPeer & { seenAt: number }>();
  private readonly stopListening: () => void;
  private readonly repeatTimer: ReturnType<typeof setInterval>;
  private sendTimer?: ReturnType<typeof setTimeout>;
  private cursor: Cursor | null = null;

  constructor(
    private readonly live: LiveConnection,
    private readonly note: string,
    private readonly onChange: (peers: PresentPeer[]) => void,
  ) {
    this.stopListening = live.listen((message) => this.receive(message));
    this.repeatTimer = setInterval(() => this.repeat(), REPEAT_MS);
    this.join();
  }

  setCursor(cursor: Cursor | null) {
    this.cursor = cursor;
    this.sendTimer ??= setTimeout(() => this.sendCursor(), THROTTLE_MS);
  }

  leave() {
    this.stopListening();
    clearInterval(this.repeatTimer);
    clearTimeout(this.sendTimer);
    this.live.send({ type: "leave", note: this.note });
  }

  private join() {
    this.live.send({ type: "join", note: this.note });
    this.sendCursor();
  }

  private sendCursor() {
    clearTimeout(this.sendTimer);
    this.sendTimer = undefined;
    this.live.send({ type: "cursor", note: this.note, cursor: this.cursor });
  }

  private receive(message: LiveMessage) {
    if (message.type === "ready") return this.join();
    if (message.type === "closed") {
      this.peers.clear();
      return this.changed();
    }
    if (!("peer" in message) || message.note !== this.note) return;

    const { peer } = message;
    if (message.type === "left") this.peers.delete(peer.id);
    else {
      const cursor = message.type === "cursor" ? message.cursor : null;
      this.peers.set(peer.id, {
        ...peer,
        cursor: isCursor(cursor) ? cursor : null,
        seenAt: Date.now(),
      });
      // Newcomers only know about themselves.
      if (message.type === "joined") this.sendCursor();
    }
    this.changed();
  }

  private repeat() {
    this.sendCursor();
    const before = this.peers.size;
    for (const [id, { seenAt }] of this.peers) {
      if (Date.now() - seenAt > GONE_MS) this.peers.delete(id);
    }
    if (this.peers.size !== before) this.changed();
  }

  private changed() {
    this.onChange([...this.peers.values()].map(({ seenAt, ...peer }) => peer));
  }
}
