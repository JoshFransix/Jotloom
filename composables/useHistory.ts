import { ApiError } from "~/lib/api-client";
import { type Edit, type Version, versionsOf } from "~/lib/notes/history";

const SETTLE_MS = 1500;

/** Every version of a note, kept up to date while it changes. */
export const useHistory = (
  noteId: string,
  /** Of the note on the server. 0 if it is not there yet. */
  noteVersion: () => number,
) => {
  const { $api } = useNuxtApp();
  const versions = shallowRef<Version[]>();
  const problem = ref("");
  let requests = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function load() {
    const request = ++requests;
    try {
      const { edits } = await $api.request<{ edits: Edit[] }>(
        `/notes/${noteId}/history`,
      );
      if (request !== requests) return;
      versions.value = versionsOf(edits);
      problem.value = "";
    } catch (error) {
      if (request !== requests) return;
      problem.value =
        error instanceof ApiError
          ? error.message
          : "Connect to the internet to see the history";
    }
  }

  watch(
    noteVersion,
    (version) => {
      clearTimeout(timer);
      if (version === 0) return;
      if (versions.value) timer = setTimeout(load, SETTLE_MS);
      else void load();
    },
    { immediate: true },
  );
  watch(useOnline(), (isNow) => {
    if (isNow && noteVersion() > 0) void load();
  });
  onBeforeUnmount(() => {
    requests++;
    clearTimeout(timer);
  });

  return { versions, problem };
};
