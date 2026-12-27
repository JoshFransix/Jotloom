import { NoteDocument, type SaveState } from "~/lib/notes/document";
import { openNotes, watchNote } from "~/lib/notes/store";

/** Fields that save themselves as they change. */
export const useNoteEditor = (id: string) => {
  const db = openNotes(useAuth().user!.id);
  const note = shallowRef<NoteDocument>();
  const saveState = ref<SaveState>("saved");
  const hasFailed = ref(false);
  const isDeleted = ref(false);
  let isClosed = false;

  NoteDocument.open(db, id, {
    onChange: () => triggerRef(note),
    onSave: (state) => (saveState.value = state),
  })
    .then((opened) => {
      if (isClosed) opened.close();
      else note.value = opened;
    })
    .catch(() => (hasFailed.value = true));

  const subscription = watchNote(db, id).subscribe({
    next: (record) => (isDeleted.value = record?.deletedAt !== undefined),
    error: () => {},
  });

  onBeforeUnmount(() => {
    isClosed = true;
    subscription.unsubscribe();
    note.value?.close();
  });

  const field = (name: "title" | "content") =>
    computed({
      get: () => note.value?.[name] ?? "",
      set: (value) => {
        if (note.value) note.value[name] = value ?? "";
      },
    });

  return {
    title: field("title"),
    content: field("content"),
    isReady: computed(() => note.value !== undefined),
    saveState,
    hasFailed,
    isDeleted,
  };
};
