export const POLL_MS = 30_000;
const SETTLE_MS = 1000;
/** For edits that someone is watching. */
export const LIVE_SETTLE_MS = 100;
const MAX_BACKOFF_MS = 60_000;

/**
 * Decides when to sync: soon after an edit, now and then to hear about other
 * devices, and less and less often while it keeps failing.
 */
export class SyncLoop {
  private running?: Promise<void>;
  private next?: Promise<void>;
  private timer?: ReturnType<typeof setTimeout>;
  private dueAt = Infinity;
  private failures = 0;
  private isStopped = false;

  /** `onDone` gets the error when a run failed. */
  constructor(
    private readonly task: () => Promise<void>,
    private readonly onDone: (error?: unknown) => void,
  ) {}

  /** Resolves after a run that started no earlier than this call. */
  now(): Promise<void> {
    if (this.running) {
      this.next ??= this.running.then(() => {
        this.next = undefined;
        return this.now();
      });
      return this.next;
    }
    this.running = this.run().finally(() => (this.running = undefined));
    return this.running;
  }

  /** For edits, which come in bursts. */
  soon(delay = SETTLE_MS) {
    if (this.failures === 0) this.schedule(delay);
  }

  /** Resolves when nothing is running any more. */
  async stop() {
    this.isStopped = true;
    this.clear();
    await this.running;
  }

  private async run() {
    if (this.isStopped) return;
    this.clear();
    try {
      await this.task();
      this.failures = 0;
      if (!this.isStopped) this.onDone();
    } catch (error) {
      this.failures++;
      if (!this.isStopped) this.onDone(error);
    }
    this.schedule(
      this.failures
        ? Math.min(MAX_BACKOFF_MS, SETTLE_MS * 2 ** this.failures)
        : POLL_MS,
    );
  }

  private schedule(delay: number) {
    const dueAt = Date.now() + delay;
    if (this.isStopped || dueAt >= this.dueAt) return;
    this.clear();
    this.dueAt = dueAt;
    this.timer = setTimeout(() => void this.now(), delay);
  }

  private clear() {
    clearTimeout(this.timer);
    this.dueAt = Infinity;
  }
}
