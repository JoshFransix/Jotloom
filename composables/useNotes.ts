import type { NoteRecord } from "~/lib/notes/database";
import { deleteNote, openNotes, watchNotes } from "~/lib/notes/store";

export const useNotes = () => {
  const myId = useAuth().user!.id;
  const db = openNotes(myId);
  const notes = shallowRef<NoteRecord[]>([]);
  const isLoading = ref(true);
  const hasFailed = ref(false);

  const subscription = watchNotes(db).subscribe({
    next: (list) => {
      // The one with your own id holds the folders and tags.
      notes.value = list.filter(({ id }) => id !== myId);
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
    hasNote: async (id: string) => {
      const note = await db.notes.get(id);
      return note !== undefined && !note.deletedAt;
    },
    removeNote: (id: string) => deleteNote(db, id),
  };
};
