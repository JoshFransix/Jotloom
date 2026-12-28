import { liveQuery, type Subscription } from "dexie";
import { ApiError } from "~/lib/api-client";
import { oneTabAtATime } from "~/lib/locks";
import { LiveConnection } from "~/lib/notes/live";
import {
  countPending,
  openNotes,
  removeNotesFromDevice,
} from "~/lib/notes/store";
import {
  NoteTooLongError,
  receiveChange,
  sendNotes,
  type SyncApi,
  syncNotes,
} from "~/lib/notes/sync";
import { LIVE_SETTLE_MS, SyncLoop } from "~/lib/notes/sync-loop";
import { PROFILE_KEY } from "~/stores/auth";

/** Live messages can get lost, so everything is compared now and then. */
const FULL_SYNC_MS = 5 * 60_000;

type SyncState = "starting" | "synced" | "offline" | "failed" | "too-long";

function stateAfter(error: unknown): SyncState {
  if (!error) return "synced";
  if (error instanceof NoteTooLongError) return "too-long";
  return error instanceof ApiError ? "failed" : "offline";
}

/** Keeps the notes of whoever is logged in up to date, on every page. */
export default defineNuxtPlugin(() => {
  const { $api } = useNuxtApp();
  const auth = useAuth();
  const state = ref<SyncState>("starting");
  const pending = ref(0);
  /** Someone else has the open note open too. */
  const hasCompany = ref(false);
  const live = new LiveConnection(
    `${useRuntimeConfig().public.apiUrl}/live`.replace(/^http/, "ws"),
  );
  /** Stays set when a session runs out, because the notes stay too. */
  let owner: string | undefined;
  let loop: SyncLoop | undefined;
  let stopping: Promise<void> | undefined;
  let refresh = () => Promise.resolve();
  let subscription: Subscription | undefined;
  let stopListening: (() => void) | undefined;

  function start(userId: string) {
    const db = openNotes(userId);
    const post = <T>(path: string, notes: unknown[]) =>
      $api.request<T>(path, { method: "POST", body: { notes }, as: userId });
    const api: SyncApi = {
      push: (notes) => post("/sync/push", notes),
      changes: (since) =>
        $api.request(`/sync/changes?since=${since}`, { as: userId }),
      pull: (notes) => post("/sync/pull", notes),
    };

    owner = userId;
    state.value = "starting";
    const inTurn = <T>(task: () => Promise<T>) =>
      oneTabAtATime(`jotloom-sync-${userId}`, task);
    let fullSyncAt = 0;
    const current = new SyncLoop(
      async () => {
        if (live.isReady && Date.now() < fullSyncAt) {
          return inTurn(() => sendNotes(db, api));
        }
        fullSyncAt = Date.now() + FULL_SYNC_MS;
        try {
          await inTurn(() => syncNotes(db, api));
        } catch (error) {
          fullSyncAt = 0;
          throw error;
        }
      },
      (error) => (state.value = stateAfter(error)),
    );
    loop = current;

    const syncAll = () => {
      fullSyncAt = 0;
      return current.now();
    };
    refresh = syncAll;
    stopListening = live.listen((message) => {
      if (["ready", "resync", "access"].includes(message.type)) void syncAll();
      if (message.type !== "change") return;
      inTurn(() => receiveChange(db, message.note, message.update)).then(
        (isUpToDate) => {
          if (!isUpToDate) void syncAll();
        },
        syncAll,
      );
    });
    live.open((isExpired) => $api.tokenFor(userId, isExpired));

    subscription = liveQuery(() => countPending(db)).subscribe({
      next: (count) => {
        pending.value = count;
        if (count > 0) {
          current.soon(hasCompany.value ? LIVE_SETTLE_MS : undefined);
        }
      },
      error: () => {},
    });
    void current.now();
  }

  function stop() {
    live.close();
    stopListening?.();
    subscription?.unsubscribe();
    stopping = loop?.stop() ?? stopping;
    loop = undefined;
    return stopping;
  }

  watch(
    () => auth.user?.id,
    (id, previous) => {
      // Starting over is the surest way to leave nothing of the other account.
      if (id && previous) return window.location.reload();
      void stop();
      if (id) start(id);
    },
    { immediate: true, flush: "sync" },
  );

  // Another tab logged out, or logged in as someone else.
  window.addEventListener("storage", ({ key }) => {
    if ((key === PROFILE_KEY || key === null) && auth.hasChangedElsewhere()) {
      window.location.reload();
    }
  });
  window.addEventListener("offline", () => live.drop());
  window.addEventListener("online", () => {
    live.restart();
    void loop?.now();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (!live.isReady) live.restart();
    void loop?.now();
  });

  return {
    provide: {
      live,
      sync: {
        state: readonly(state),
        pending: readonly(pending),
        hasCompany,

        /** Sends everything now, and says how many notes did not make it. */
        async flush() {
          await loop?.now();
          return owner ? countPending(openNotes(owner)) : 0;
        },

        /** Fetches everything new now, without waiting to hear about it. */
        refresh: () => refresh(),

        /** Ends the session first. Without that, the notes have to stay. */
        async logOut() {
          await $api.close();
          await stop();
          if (owner) await removeNotesFromDevice(owner);
        },
      },
    },
  };
});
