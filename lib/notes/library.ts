import type { NotesDatabase } from "./database";
import { NoteDocument } from "./document";

export const FOLDER_COLORS = [
  "#2fc7de",
  "#fbbf24",
  "#c4b5fd",
  "#f472b6",
  "#a3e635",
  "#fb923c",
];
export const MAX_FOLDER_NAME = 40;
export const MAX_TAG = 30;

export interface FolderLook {
  name: string;
  color: string;
}

export interface Folder extends FolderLook {
  id: string;
}

export interface Shelves {
  folders: Folder[];
  folderOf: Map<string, Folder>;
  tagsOf: Map<string, string[]>;
}

export const cleanTag = (text: string) =>
  text
    .trim()
    .replace(/^#+\s*/, "")
    .replace(/\s+/g, " ")
    .slice(0, MAX_TAG)
    .trim()
    .toLowerCase();

/** Every tag has a key of its own, so two devices can tag a note at once. */
const tagKey = (noteId: string, tag: string) => `${noteId} ${tag}`;

function splitTagKey(key: string) {
  const end = key.indexOf(" ");
  return [key.slice(0, end), key.slice(end + 1)] as const;
}

/**
 * How someone has organized their notes. Only they can see it. It is saved and
 * synced as one more note, whose id is the id of the person.
 */
export class Library {
  private constructor(private readonly doc: NoteDocument) {}

  static async open(
    db: NotesDatabase,
    userId: string,
    onChange: (shelves: Shelves) => void,
  ) {
    const library = new Library(
      await NoteDocument.open(db, userId, {
        onChange: () => onChange(library.read()),
        onSave: () => {},
      }),
    );
    onChange(library.read());
    return library;
  }

  close() {
    this.doc.close();
  }

  private get folders() {
    return this.doc.map<FolderLook>("folders");
  }
  /** Folder ids by note id. */
  private get places() {
    return this.doc.map<string>("places");
  }
  private get tags() {
    return this.doc.map<true>("tags");
  }

  read(): Shelves {
    const folders = [...this.folders]
      .map(([id, look]) => ({ id, ...look }))
      .sort((a, b) => a.name.localeCompare(b.name) || (a.id < b.id ? -1 : 1));
    const byId = new Map(folders.map((folder) => [folder.id, folder]));

    const folderOf = new Map<string, Folder>();
    for (const [noteId, folderId] of this.places) {
      // Another device may have removed the folder at the same moment.
      const folder = byId.get(folderId);
      if (folder) folderOf.set(noteId, folder);
    }

    const tagsOf = new Map<string, string[]>();
    for (const key of [...this.tags.keys()].sort()) {
      const [noteId, tag] = splitTagKey(key);
      tagsOf.set(noteId, [...(tagsOf.get(noteId) ?? []), tag]);
    }
    return { folders, folderOf, tagsOf };
  }

  addFolder(look: FolderLook) {
    const id = crypto.randomUUID();
    this.folders.set(id, look);
    return id;
  }

  changeFolder(id: string, look: FolderLook) {
    if (this.folders.has(id)) this.folders.set(id, look);
  }

  /** The notes in it stay, outside of any folder. */
  removeFolder(id: string) {
    this.doc.together(() => {
      this.folders.delete(id);
      for (const [noteId, folderId] of [...this.places]) {
        if (folderId === id) this.places.delete(noteId);
      }
    });
  }

  move(noteId: string, folderId: string | null) {
    if (folderId) this.places.set(noteId, folderId);
    else this.places.delete(noteId);
  }

  addTag(noteId: string, text: string) {
    const tag = cleanTag(text);
    if (tag) this.tags.set(tagKey(noteId, tag), true);
  }

  removeTag(noteId: string, tag: string) {
    this.tags.delete(tagKey(noteId, tag));
  }

  forget(noteId: string) {
    this.doc.together(() => {
      this.places.delete(noteId);
      for (const key of [...this.tags.keys()]) {
        if (splitTagKey(key)[0] === noteId) this.tags.delete(key);
      }
    });
  }
}
