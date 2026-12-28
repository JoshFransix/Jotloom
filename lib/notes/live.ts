import type { NoteStamp } from "./sync";

export interface Peer {
  id: string;
  user_id: string;
  name: string;
}

export type LiveMessage =
  | { type: "ready" | "resync" | "alive" | "closed" }
  | { type: "access"; note: string }
  | { type: "change"; note: NoteStamp; update?: string }
  | { type: "joined" | "left"; note: string; peer: Peer }
  | { type: "cursor"; note: string; peer: Peer; cursor: unknown };

/** The server is silent for 25 seconds at most. */
const SILENCE_MS = 60_000;
const MAX_BACKOFF_MS = 30_000;
const LOGIN_NEEDED = 4401;

type GetToken = (isExpired: boolean) => Promise<string>;

/**
 * Hears about changes as they happen. It comes back by itself after a lost
 * connection, and listeners then get `ready` again.
 */
export class LiveConnection {
  isReady = false;
  private readonly listeners = new Set<(message: LiveMessage) => void>();
  private getToken?: GetToken;
  private socket?: WebSocket;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private silenceTimer?: ReturnType<typeof setTimeout>;
  private failures = 0;
  private isExpired = false;
  /** Goes up with every attempt, so late answers to older ones are ignored. */
  private attempt = 0;

  constructor(private readonly url: string) {}

  open(getToken: GetToken) {
    this.getToken = getToken;
    void this.connect();
  }

  close() {
    this.getToken = undefined;
    clearTimeout(this.retryTimer);
    this.drop();
  }

  /** For when the connection is known to be gone, or back. */
  restart() {
    if (!this.getToken) return;
    this.drop();
    void this.connect();
  }

  drop() {
    this.attempt++;
    clearTimeout(this.silenceTimer);
    this.socket?.close();
    this.socket = undefined;
    if (!this.isReady) return;
    this.isReady = false;
    this.emit({ type: "closed" });
  }

  listen(listener: (message: LiveMessage) => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  send(message: object) {
    if (this.isReady) this.socket?.send(JSON.stringify(message));
  }

  private async connect() {
    clearTimeout(this.retryTimer);
    const attempt = ++this.attempt;
    const isCurrent = () => attempt === this.attempt;
    let token: string;
    try {
      token = await this.getToken!(this.isExpired);
    } catch {
      if (isCurrent()) this.retry();
      return;
    }
    if (!isCurrent()) return;

    this.isExpired = false;
    const socket = new WebSocket(this.url);
    this.socket = socket;
    this.expectMessage();
    socket.onopen = () => socket.send(JSON.stringify({ type: "auth", token }));
    socket.onmessage = ({ data }) => {
      if (!isCurrent()) return;
      this.expectMessage();
      const message: LiveMessage = JSON.parse(data);
      if (message.type === "ready") {
        this.isReady = true;
        this.failures = 0;
      }
      this.emit(message);
    };
    socket.onclose = ({ code }) => {
      if (!isCurrent()) return;
      this.isExpired = code === LOGIN_NEEDED;
      // Nothing is wrong when only the token ran out, so come straight back.
      const isRoutine = this.isExpired && this.isReady;
      this.drop();
      if (isRoutine) void this.connect();
      else this.retry();
    };
  }

  private expectMessage() {
    clearTimeout(this.silenceTimer);
    this.silenceTimer = setTimeout(() => {
      this.drop();
      this.retry();
    }, SILENCE_MS);
  }

  private retry() {
    if (!this.getToken) return;
    const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** this.failures++);
    clearTimeout(this.retryTimer);
    // Spread out, so a restarted server does not meet everyone at once.
    this.retryTimer = setTimeout(
      () => void this.connect(),
      delay * (0.5 + Math.random() / 2),
    );
  }

  private emit(message: LiveMessage) {
    for (const listener of [...this.listeners]) listener(message);
  }
}
