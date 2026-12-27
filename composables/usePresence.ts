import type { ShallowRef } from "vue";
import type { NoteDocument } from "~/lib/notes/document";
import { Presence, type PresentPeer } from "~/lib/notes/presence";

/** Who else has the note open. Sends out where the caret is in its text. */
export const usePresence = (
  noteId: string,
  note: ShallowRef<NoteDocument | undefined>,
  isOnServer: Ref<boolean>,
  textarea: () => HTMLTextAreaElement | null,
) => {
  const { $live, $sync } = useNuxtApp();
  const peers = shallowRef<PresentPeer[]>([]);
  let presence: Presence | undefined;

  watch(
    isOnServer,
    (isKnown) => {
      if (!isKnown || presence) return;
      presence = new Presence($live, noteId, (present) => {
        peers.value = present;
        $sync.hasCompany.value = present.length > 0;
      });
      shareCaret();
    },
    { immediate: true },
  );

  function shareCaret() {
    const area = textarea();
    if (!presence || !note.value) return;
    presence.setCursor(
      area && area === document.activeElement
        ? {
            start: note.value.anchorAt("content", area.selectionStart),
            end: note.value.anchorAt("content", area.selectionEnd),
          }
        : null,
    );
  }

  onMounted(() => document.addEventListener("selectionchange", shareCaret));
  onBeforeUnmount(() => {
    document.removeEventListener("selectionchange", shareCaret);
    presence?.leave();
    $sync.hasCompany.value = false;
  });

  return { peers, shareCaret };
};
