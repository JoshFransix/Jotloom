import type { NoteRecord } from "~/lib/notes/database";
import {
  type Anchor,
  type Field,
  NoteDocument,
  type SaveState,
} from "~/lib/notes/document";
import { openNotes, watchNote } from "~/lib/notes/store";

type FieldElement = HTMLInputElement | HTMLTextAreaElement;

/** Fields that save themselves as they change. */
export const useNoteEditor = (
  id: string,
  elementOf: (field: Field) => FieldElement | null,
) => {
  const db = openNotes(useAuth().user!.id);
  const note = shallowRef<NoteDocument>();
  const record = shallowRef<NoteRecord>();
  const saveState = ref<SaveState>("saved");
  const hasFailed = ref(false);
  let isClosed = false;
  let changes = 0;
  let isRestoring = false;

  function caret() {
    const field = (["title", "content"] as const).find(
      (name) => elementOf(name) === document.activeElement,
    );
    const element = field && elementOf(field);
    const opened = note.value;
    if (!element || !opened) return null;

    const { selectionStart, selectionEnd, selectionDirection, scrollTop } =
      element;
    const start = opened.anchorAt(field, selectionStart ?? 0);
    const end = opened.anchorAt(field, selectionEnd ?? 0);
    return () => {
      if (element !== document.activeElement) return;
      element.setSelectionRange(
        opened.indexOf(field, start),
        opened.indexOf(field, end),
        selectionDirection ?? undefined,
      );
      element.scrollTop = scrollTop;
    };
  }

  /** Browsers move the caret to the end when a field gets new text. */
  function mergeAroundCaret(merge: () => void) {
    // Until the page has caught up, its caret belongs to the older text.
    const restore = isRestoring ? null : caret();
    const before = changes;
    merge();
    if (!restore || changes === before) return;
    isRestoring = true;
    void nextTick(() => {
      isRestoring = false;
      restore();
    });
  }

  async function open() {
    try {
      const opened = await NoteDocument.open(db, id, {
        onMerge: mergeAroundCaret,
        onChange: () => {
          changes++;
          triggerRef(note);
        },
        onSave: (state) => (saveState.value = state),
      });
      if (isClosed) return opened.close();
      note.value?.close();
      note.value = opened;
    } catch {
      hasFailed.value = true;
    }
  }
  void open();

  const isReadOnly = computed(() => record.value?.role === "viewer");
  // Edits the server refused are still in the open document, so start afresh.
  watch(isReadOnly, (isNow) => {
    if (isNow && note.value) void open();
  });

  const subscription = watchNote(db, id).subscribe({
    next: (current) => (record.value = current),
    error: () => {},
  });

  onBeforeUnmount(() => {
    isClosed = true;
    subscription.unsubscribe();
    note.value?.close();
  });

  const field = (name: Field) =>
    computed({
      get: () => note.value?.[name] ?? "",
      set: (value) => {
        if (note.value) note.value[name] = value ?? "";
      },
    });

  return {
    note,
    title: field("title"),
    content: field("content"),
    isReady: computed(() => note.value !== undefined),
    /** The server knows the note, so others can have it open too. */
    isOnServer: computed(() => (record.value?.version ?? 0) > 0),
    /** Something has been written, so there is a note. */
    isStored: computed(() => record.value !== undefined),
    isReadOnly,
    role: computed(() => record.value?.role ?? "owner"),
    saveState,
    hasFailed,
  };
};
