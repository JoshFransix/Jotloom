import type { NoteRecord } from "~/lib/notes/database";
import { deleteNote, openNotes, watchNotes } from "~/lib/notes/store";

export const useNotes = () => {
  const db = openNotes(useAuth().user!.id);
  const notes = shallowRef<NoteRecord[]>([]);
  const isLoading = ref(true);
  const hasFailed = ref(false);

  const subscription = watchNotes(db).subscribe({
    next: (list) => {
      notes.value = list;
      isLoading.value = false;
    },
    error: () => {
      hasFailed.value = true;
      isLoading.value = false;
    },
  });
  onBeforeUnmount(() => subscription.unsubscribe());

  return {
    notes,
    isLoading,
    hasFailed,
    removeNote: (id: string) => deleteNote(db, id),
  };
};
