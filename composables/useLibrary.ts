import type { InjectionKey } from "vue";
import { Library, type Shelves } from "~/lib/notes/library";
import { openNotes } from "~/lib/notes/store";

const KEY: InjectionKey<ReturnType<typeof openLibrary>> = Symbol("library");

function openLibrary() {
  const myId = useAuth().user!.id;
  const shelves = shallowRef<Shelves>({
    folders: [],
    folderOf: new Map(),
    tagsOf: new Map(),
  });
  let library: Library | undefined;
  let isClosed = false;

  const opening = Library.open(
    openNotes(myId),
    myId,
    (current) => (shelves.value = current),
  ).then((opened) => {
    if (isClosed) opened.close();
    else library = opened;
  });
  // The list says so when the notes on this device cannot be read.
  opening.catch(() => {});

  onBeforeUnmount(() => {
    isClosed = true;
    library?.close();
  });

  return {
    folders: computed(() => shelves.value.folders),
    folderOf: computed(() => shelves.value.folderOf),
    tagsOf: computed(() => shelves.value.tagsOf),
    organize: (change: (library: Library) => void) => {
      if (library) change(library);
    },
  };
}

/** The folders and tags, for this component and everything inside it. */
export const provideLibrary = () => {
  const library = openLibrary();
  provide(KEY, library);
  return library;
};

export const useLibrary = () => inject(KEY)!;
