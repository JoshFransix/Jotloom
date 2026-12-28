import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveConnection, type LiveMessage, type Peer } from "./live";
import { Presence, type PresentPeer } from "./presence";

class FakeSocket {
  static all: FakeSocket[] = [];
  static get last() {
    return FakeSocket.all.at(-1)!;
  }
  onopen?: () => void;
  onmessage?: (event: { data: string }) => void;
  onclose?: (event: { code: number }) => void;
  close = vi.fn();
  readonly sent: { type: string; [key: string]: unknown }[] = [];

  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(JSON.parse(data));
  }
  receive(message: object) {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
  accept() {
    this.onopen?.();
    this.receive({ type: "ready" });
  }
}

const settle = () => vi.advanceTimersByTimeAsync(0);

describe("live", () => {
  let live: LiveConnection;
  let heard: LiveMessage["type"][];
  const getToken = vi.fn(async (_isExpired: boolean) => "token");

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.stubGlobal("WebSocket", FakeSocket);
    FakeSocket.all = [];
    heard = [];
    live = new LiveConnection("ws://test/live");
    live.listen(({ type }) => heard.push(type));
    live.open(getToken);
    await settle();
  });
  afterEach(() => {
    live.close();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  describe("LiveConnection", () => {
    it("logs in first and sends nothing before that", () => {
      live.send({ type: "early" });
      FakeSocket.last.accept();
      live.send({ type: "later" });
      expect(FakeSocket.last.sent).toEqual([
        { type: "auth", token: "token" },
        { type: "later" },
      ]);
      expect(heard).toEqual(["ready"]);
    });

    it("comes back at once with a new token when it ran out", async () => {
      FakeSocket.last.accept();
      FakeSocket.last.onclose?.({ code: 4401 });
      await settle();
      expect(getToken).toHaveBeenLastCalledWith(true);
      expect(FakeSocket.all).toHaveLength(2);
      FakeSocket.last.accept();
      expect(heard).toEqual(["ready", "closed", "ready"]);
    });

    it("waits longer after each failure", async () => {
      for (const longest of [1000, 2000, 4000]) {
        const count = FakeSocket.all.length;
        FakeSocket.last.onclose?.({ code: 1006 });
        await vi.advanceTimersByTimeAsync(longest / 2 - 1);
        expect(FakeSocket.all).toHaveLength(count);
        await vi.advanceTimersByTimeAsync(longest / 2 + 1);
        expect(FakeSocket.all).toHaveLength(count + 1);
      }
    });

    it("gives up on a silent connection", async () => {
      FakeSocket.last.accept();
      await vi.advanceTimersByTimeAsync(50_000);
      FakeSocket.last.receive({ type: "alive" });
      await vi.advanceTimersByTimeAsync(50_000);
      expect(live.isReady).toBe(true);
      await vi.advanceTimersByTimeAsync(12_000);
      expect(FakeSocket.all).toHaveLength(2);
    });

    it("stays closed, whatever still arrives", async () => {
      const socket = FakeSocket.last;
      socket.accept();
      live.close();
      socket.receive({ type: "resync" });
      socket.onclose?.({ code: 1006 });
      live.restart();
      await vi.advanceTimersByTimeAsync(120_000);
      expect(heard).toEqual(["ready", "closed"]);
      expect(FakeSocket.all).toHaveLength(1);
    });
  });

  describe("Presence", () => {
    let presence: Presence;
    let peers: PresentPeer[];
    const bob: Peer = { id: "p1", user_id: "2", name: "Bob" };
    const cursor = { start: 1, end: 2 };
    const sent = () => FakeSocket.last.sent.map(({ type }) => type).slice(1);

    beforeEach(() => {
      peers = [];
      FakeSocket.last.accept();
      presence = new Presence(live, "note", (present) => (peers = present));
    });
    afterEach(() => presence.leave());

    it("answers newcomers, who know of nobody yet", () => {
      expect(sent()).toEqual(["join", "cursor"]);
      FakeSocket.last.receive({ type: "joined", note: "note", peer: bob });
      expect(peers).toEqual([{ ...bob, cursor: null }]);
      expect(sent()).toEqual(["join", "cursor", "cursor"]);
    });

    it("follows cursors in this note only", () => {
      const message = { type: "cursor", peer: bob, cursor };
      FakeSocket.last.receive({ ...message, note: "other" });
      expect(peers).toEqual([]);
      FakeSocket.last.receive({ ...message, note: "note" });
      expect(peers).toEqual([{ ...bob, cursor }]);
      FakeSocket.last.receive({ ...message, note: "note", cursor: "odd" });
      expect(peers).toEqual([{ ...bob, cursor: null }]);
      FakeSocket.last.receive({ type: "left", note: "note", peer: bob });
      expect(peers).toEqual([]);
    });

    it("sends the latest of many moves", async () => {
      for (let start = 0; start < 5; start++) {
        presence.setCursor({ start, end: start });
      }
      await vi.advanceTimersByTimeAsync(100);
      expect(sent()).toEqual(["join", "cursor", "cursor"]);
      expect(FakeSocket.last.sent.at(-1)?.cursor).toEqual({ start: 4, end: 4 });
    });

    it("forgets those who went quiet", async () => {
      FakeSocket.last.receive({ type: "cursor", note: "note", peer: bob });
      for (let i = 0; i < 3; i++) {
        await vi.advanceTimersByTimeAsync(20_000);
        FakeSocket.last.receive({ type: "alive" });
      }
      expect(peers).toEqual([]);
    });

    it("joins again after a lost connection", async () => {
      FakeSocket.last.receive({ type: "joined", note: "note", peer: bob });
      FakeSocket.last.onclose?.({ code: 1006 });
      expect(peers).toEqual([]);
      await vi.advanceTimersByTimeAsync(1000);
      FakeSocket.last.accept();
      expect(sent()).toEqual(["join", "cursor"]);
    });
  });
});
