import { liveQuery, type Subscription } from "dexie";
import { ApiError } from "~/lib/api-client";
import { oneTabAtATime } from "~/lib/locks";
import {
  countPending,
  openNotes,
  removeNotesFromDevice,
} from "~/lib/notes/store";
import { NoteTooLongError, type SyncApi, syncNotes } from "~/lib/notes/sync";
import { SyncLoop } from "~/lib/notes/sync-loop";
import { PROFILE_KEY } from "~/stores/auth";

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
  /** Stays set when a session runs out, because the notes stay too. */
  let owner: string | undefined;
  let loop: SyncLoop | undefined;
  let stopping: Promise<void> | undefined;
  let subscription: Subscription | undefined;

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
    const current = new SyncLoop(
      () => oneTabAtATime(`jotloom-sync-${userId}`, () => syncNotes(db, api)),
      (error) => (state.value = stateAfter(error)),
    );
    loop = current;
    subscription = liveQuery(() => countPending(db)).subscribe({
      next: (count) => {
        pending.value = count;
        if (count > 0) current.soon();
      },
      error: () => {},
    });
    void current.now();
  }

  function stop() {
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
  window.addEventListener("online", () => void loop?.now());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void loop?.now();
  });

  return {
    provide: {
      sync: {
        state: readonly(state),
        pending: readonly(pending),

        /** Sends everything now, and says how many notes did not make it. */
        async flush() {
          await loop?.now();
          return owner ? countPending(openNotes(owner)) : 0;
        },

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
