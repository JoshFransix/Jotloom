<template>
  <div>
    <div
      class="workspace tw-text-ink"
      :class="{ 'is-reading': openId, 'has-menu': isMenuOpen }"
    >
      <SideNav
        class="nav tw-bg-panel"
        :view="view"
        :tag="tag"
        :tags="tags"
        :counts="counts"
        @add-new="addNote"
        @select-view="selectView"
        @select-tag="selectTag"
        @new-folder="editingFolder = {}"
        @edit-folder="editingFolder = { folder: $event }"
        @delete-folder="folderToDelete = $event"
        @logout="auth.SET_LOGOUT(true)"
      />
      <NoteList
        class="list"
        :notes="listed"
        :heading="heading"
        :open-id="openId"
        :sync-text="syncText"
        :is-loading="isLoading || isFetching"
        @open="openNote($event.id)"
        @share="shareFromList"
        @delete="noteToDelete = $event"
        @add-new="addNote"
        @search="isSearching = true"
        @menu="isMenuOpen = true"
        @logout="auth.SET_LOGOUT(true)"
      />

      <main class="main">
        <Transition name="rise" mode="out-in">
          <NoteEditor
            v-if="openId"
            :key="openId"
            :note-id="openId"
            :is-new="openId === draftId"
            :open-tab="isPanelOpen ? panelTab : null"
            :version="openVersion"
            @close="closeNote"
            @share="togglePanel('people')"
            @history="togglePanel('history')"
            @close-version="openVersion = null"
            @delete="noteToDelete = current ?? null"
            @new-folder="editingFolder = { noteId: openId }"
            @peers="peers = $event"
          />
          <div
            v-else
            class="nothing-open tw-m-auto tw-max-w-sm tw-p-6 tw-text-center"
          >
            <img
              class="tw-mx-auto tw-mb-3 tw-w-52"
              src="~/assets/svg/note-taking-00.svg"
              alt=""
            />
            <h2 class="tw-text-xl">
              {{
                notes.length
                  ? "Pick a note, or start a new one"
                  : "Start your first note"
              }}
            </h2>
            <p class="tw-mt-2 tw-text-sm tw-text-muted">
              Everything you write is saved on this device first, so you can
              keep going without a connection.
            </p>
          </div>
        </Transition>
      </main>

      <Transition name="fade">
        <div
          v-if="isMenuOpen || (isPanelVisible && !isWide)"
          class="shade"
          @click="closeOverlays"
        ></div>
      </Transition>
      <PanelRail
        class="rail"
        :class="{ away: !openId || (isPanelOpen && isWide) }"
        :open-tab="isPanelVisible ? panelTab : null"
        :can-see-history="canSeeHistory"
        @open="togglePanel"
      />
      <aside class="side tw-bg-panel" :class="{ open: isPanelVisible }">
        <Transition name="fade" mode="out-in">
          <SidePanel
            v-if="isPanelVisible"
            :key="openId"
            class="tw-h-full"
            :note-id="openId"
            :note-version="current?.version ?? 0"
            :peers="peers"
            v-model:tab="panelTab"
            :can-see-history="canSeeHistory"
            :open-version-id="openVersion?.id"
            @open-version="showVersion"
            @close="isPanelOpen = false"
          />
        </Transition>
      </aside>
    </div>

    <SearchDialog
      v-if="isSearching"
      :notes="notes"
      @close="isSearching = false"
      @open="openFound"
    />
    <FolderDialog
      v-if="editingFolder"
      :folder="editingFolder.folder"
      @close="editingFolder = null"
      @save="saveFolder"
    />

    <ConfirmDialog
      v-if="folderToDelete"
      ref="folderDialog"
      title="Delete Folder"
      :question="`Are you sure you want to delete ${folderToDelete.name}?`"
      detail="The notes in it stay, without a folder."
      @close="folderToDelete = null"
      @confirm="deleteFolder"
    />
    <ConfirmDialog
      v-if="noteToDelete"
      ref="noteDialog"
      :title="isMine ? 'Delete Note' : 'Leave Note'"
      :question="
        isMine
          ? 'Are you sure you want to delete this note?'
          : 'Are you sure you want to leave this note?'
      "
      :detail="
        !isMine
          ? 'It goes from your list only. You can come back through a link.'
          : noteToDelete.isShared
            ? 'It will be gone for everyone it is shared with.'
            : undefined
      "
      :is-busy="isDeleting"
      @close="noteToDelete = null"
      @confirm="deleteNote"
    />
    <Logout @close-dialog="auth.SET_LOGOUT(false)" />

    <v-snackbar v-model="hasError" color="red" location="top">
      {{ errorText }}
      <template #actions>
        <v-btn
          icon="mdi-close"
          variant="text"
          aria-label="Close"
          @click="hasError = false"
        />
      </template>
    </v-snackbar>
  </div>
</template>

<script setup lang="ts">
import ConfirmDialog from "~/components/Dashboard/ConfirmDialog.vue";
import FolderDialog from "~/components/Dashboard/FolderDialog.vue";
import NoteEditor from "~/components/Dashboard/NoteEditor.vue";
import NoteList from "~/components/Dashboard/NoteList.vue";
import PanelRail from "~/components/Dashboard/PanelRail.vue";
import SearchDialog from "~/components/Dashboard/SearchDialog.vue";
import SidePanel, { type PanelTab } from "~/components/Dashboard/SidePanel.vue";
import Logout from "~/components/Logout.vue";
import SideNav from "~/components/Nav/SideNav.vue";
import type { NoteRecord } from "~/lib/notes/database";
import type { Version } from "~/lib/notes/history";
import type { Folder, FolderLook } from "~/lib/notes/library";
import type { PresentPeer } from "~/lib/notes/presence";

const auth = useAuth();
const route = useRoute();
const router = useRouter();
const { $sync } = useNuxtApp();
const isOnline = useOnline();
const isPhone = useMedia("(max-width: 767px)");
const isWide = useMedia("(min-width: 1291px)");
const { notes, isLoading, hasFailed, hasNote, removeNote } = useNotes();
const { folders, folderOf, tagsOf, organize } = provideLibrary();

const hasError = ref(false);
const errorText = ref("");
function showError(text: string) {
  errorText.value = text;
  hasError.value = true;
}
watch(hasFailed, () =>
  showError("Your notes could not be read from this device"),
);

// What the list shows

/** "all", "shared", or the id of a folder. */
const view = ref("all");
const tag = ref("");

const tags = computed(() =>
  [
    ...new Set(notes.value.flatMap(({ id }) => tagsOf.value.get(id) ?? [])),
  ].sort(),
);
const counts = computed(() => {
  const count = new Map([
    ["all", notes.value.length],
    ["shared", notes.value.filter(({ role }) => role !== "owner").length],
  ]);
  for (const { id } of notes.value) {
    const folder = folderOf.value.get(id);
    if (folder) count.set(folder.id, (count.get(folder.id) ?? 0) + 1);
  }
  return count;
});

const listed = computed(() =>
  notes.value.filter(({ id, role }) => {
    if (tag.value && !tagsOf.value.get(id)?.includes(tag.value)) return false;
    if (view.value === "all") return true;
    if (view.value === "shared") return role !== "owner";
    return folderOf.value.get(id)?.id === view.value;
  }),
);
const heading = computed(() => {
  const name =
    view.value === "shared"
      ? "Shared with me"
      : (folders.value.find(({ id }) => id === view.value)?.name ??
        "All notes");
  return tag.value ? `${name}, ${tag.value}` : name;
});

// Folders and tags can also disappear on another device.
watch([folders, tags], () => {
  const isKnown =
    ["all", "shared"].includes(view.value) ||
    folders.value.some(({ id }) => id === view.value);
  if (!isKnown) view.value = "all";
  if (!tags.value.includes(tag.value)) tag.value = "";
});

function selectView(id: string) {
  view.value = id;
  tag.value = "";
  isMenuOpen.value = false;
}

function selectTag(name: string) {
  tag.value = name;
  isMenuOpen.value = false;
}

// The open note, which the address remembers

/** A new note, until something is written in it. */
const draftId = ref("");
const peers = shallowRef<PresentPeer[]>([]);
const wantedId = computed(() =>
  typeof route.query.note === "string" ? route.query.note : "",
);
const current = computed(() =>
  notes.value.find(({ id }) => id === wantedId.value),
);
const openId = computed(
  () =>
    current.value?.id ??
    (wantedId.value === draftId.value ? draftId.value : ""),
);

/** On a phone a note covers the list, so going back should return to it. */
const openNote = (id: string) =>
  navigateTo(
    { path: "/dashboard", query: { note: id } },
    { replace: !isPhone.value || wantedId.value !== "" },
  );

function closeNote() {
  const previous = window.history.state?.back;
  if (isPhone.value && previous === "/dashboard") router.back();
  else void navigateTo("/dashboard", { replace: true });
}

function addNote() {
  // Asks the browser not to clear the notes when the device runs low on space.
  void navigator.storage?.persist?.();
  isMenuOpen.value = false;
  if (openId.value && openId.value === draftId.value) return;
  if (view.value === "shared") view.value = "all";
  tag.value = "";
  const id = crypto.randomUUID();
  draftId.value = id;
  if (view.value !== "all") {
    organize((library) => library.move(id, view.value));
  }
  void openNote(id);
}

watch(wantedId, async (_, previous) => {
  if (previous !== draftId.value) return;
  draftId.value = "";
  if (previous && !(await hasNote(previous))) {
    organize((library) => library.forget(previous));
  }
});

let removedId = "";
watch(current, (now, before) => {
  if (now && now.id === draftId.value) draftId.value = "";
  if (now || before?.id !== wantedId.value) return;
  if (before.id !== removedId) {
    showError(
      before.role === "owner"
        ? "This note was deleted somewhere else"
        : "This note was deleted, or is no longer shared with you",
    );
  }
  closeNote();
});

// An address of a note that is not here, and is not on its way either.
watch(
  [wantedId, isLoading, $sync.state],
  async ([id, isReading, state]) => {
    if (!id || openId.value || isReading || state === "starting") return;
    if (!(await hasNote(id)) && wantedId.value === id && !openId.value) {
      void navigateTo("/dashboard", { replace: true });
    }
  },
  { immediate: true },
);

// Everything on top of the list and the note

const isMenuOpen = ref(false);
const isPanelOpen = ref(isWide.value);
const panelTab = ref<PanelTab>("people");
const isPanelVisible = computed(() => isPanelOpen.value && openId.value !== "");
const isSearching = ref(false);

watch(isWide, (isNow) => (isPanelOpen.value = isNow));
watch(openId, () => {
  openVersion.value = null;
  if (!isWide.value) isPanelOpen.value = false;
});

function togglePanel(tab: PanelTab) {
  isPanelOpen.value = !isPanelOpen.value || panelTab.value !== tab;
  panelTab.value = tab;
}

/** An earlier version, shown instead of the open note. */
const openVersion = shallowRef<Version | null>(null);
const canSeeHistory = computed(() => current.value?.role !== "viewer");
watch(canSeeHistory, (canNow) => {
  if (!canNow) openVersion.value = null;
});

function showVersion(version: Version) {
  openVersion.value = version;
  if (!isWide.value) isPanelOpen.value = false;
}

function closeOverlays() {
  isMenuOpen.value = false;
  if (!isWide.value) isPanelOpen.value = false;
}

async function shareFromList({ id }: NoteRecord) {
  await openNote(id);
  await nextTick();
  panelTab.value = "people";
  isPanelOpen.value = true;
}

function openFound({ id }: NoteRecord) {
  void openNote(id);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    if (isMenuOpen.value || (isPanelVisible.value && !isWide.value)) {
      closeOverlays();
    } else openVersion.value = null;
  }
  if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) {
    return;
  }
  event.preventDefault();
  isSearching.value = true;
}
onMounted(() => window.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));

// Folders

/** Without a folder it is a new one, for the note with this id if there is one. */
const editingFolder = ref<{ folder?: Folder; noteId?: string } | null>(null);
const folderToDelete = ref<Folder | null>(null);
const folderDialog = ref<InstanceType<typeof ConfirmDialog>>();

function saveFolder(look: FolderLook) {
  const { folder, noteId } = editingFolder.value!;
  organize((library) => {
    if (folder) return library.changeFolder(folder.id, look);
    const id = library.addFolder(look);
    if (noteId) library.move(noteId, id);
  });
}

function deleteFolder() {
  const { id } = folderToDelete.value!;
  folderDialog.value?.close();
  organize((library) => library.removeFolder(id));
}

// Deleting and leaving

const noteToDelete = shallowRef<NoteRecord | null>(null);
const noteDialog = ref<InstanceType<typeof ConfirmDialog>>();
const isDeleting = ref(false);
const isMine = computed(() => noteToDelete.value?.role === "owner");

async function deleteNote() {
  const { id } = noteToDelete.value!;
  isDeleting.value = true;
  try {
    removedId = id;
    await removeNote(id);
    organize((library) => library.forget(id));
    noteDialog.value?.close();
  } catch {
    showError(isMine.value ? "Failed to delete note" : "Failed to leave note");
  } finally {
    isDeleting.value = false;
  }
}

// Syncing

// The first time on a device there is nothing to show until the notes arrive.
const isFetching = computed(
  () => notes.value.length === 0 && $sync.state.value === "starting",
);

const syncText = computed(() => {
  const isWaiting = $sync.pending.value > 0;
  if (!isOnline.value || $sync.state.value === "offline") {
    return isWaiting
      ? "You are offline. Your changes will sync when you are back."
      : "You are offline. Your notes keep saving on this device.";
  }
  if ($sync.state.value === "too-long") {
    return "A note is too long to sync. It is only on this device.";
  }
  if ($sync.state.value === "failed") {
    return "Sync is not working right now. Your notes are safe on this device.";
  }
  return isWaiting || $sync.state.value === "starting"
    ? "Syncing your notes"
    : "All your notes are synced";
});
</script>

<style scoped>
.workspace {
  position: fixed;
  inset: 0;
  display: flex;
  overflow: hidden;
  background: var(--page);
}

.nav {
  flex: none;
  width: 216px;
}

.list {
  position: relative;
  flex: none;
  width: 312px;
  border-right: 1px solid var(--line);
}

.main {
  position: relative;
  display: flex;
  flex: 1;
  min-width: 0;
}

.main > * {
  width: 100%;
}

.rail {
  flex: none;
  width: 73px;
  transition:
    margin-right 0.35s var(--glide),
    visibility 0.35s;
}

.rail.away {
  margin-right: -73px;
  visibility: hidden;
}

.side {
  flex: none;
  width: 288px;
  margin-right: -288px;
  visibility: hidden;
  transition:
    margin-right 0.35s var(--glide),
    transform 0.35s var(--glide),
    visibility 0.35s;
}

.side.open {
  margin-right: 0;
  visibility: visible;
}

.shade {
  position: absolute;
  z-index: 10;
  inset: 0;
  background: rgba(5, 10, 22, 0.6);
}

@media (max-width: 1290px) {
  .list {
    width: 272px;
  }

  .side {
    position: absolute;
    z-index: 11;
    top: 0;
    right: 0;
    bottom: 0;
    width: 300px;
    margin-right: 0;
    transform: translateX(100%);
  }

  .side.open {
    transform: none;
  }
}

@media (max-width: 1023px) {
  .nav {
    position: absolute;
    z-index: 11;
    top: 0;
    bottom: 0;
    left: 0;
    width: 260px;
    transform: translateX(-100%);
    visibility: hidden;
    transition:
      transform 0.35s var(--glide),
      visibility 0.35s;
  }

  .has-menu .nav {
    transform: none;
    visibility: visible;
  }
}

@media (max-width: 767px) {
  .list,
  .main {
    position: absolute;
    inset: 0;
    width: 100%;
    border: 0;
    transition:
      transform 0.35s var(--glide),
      visibility 0.35s;
  }

  .main {
    background: var(--page);
    transform: translateX(100%);
    visibility: hidden;
  }

  .is-reading .main {
    transform: none;
    visibility: visible;
  }

  .is-reading .list {
    transform: translateX(-25%);
    visibility: hidden;
  }

  /* It stays in view while the page slides away. */
  .main .rise-leave-active {
    transition: opacity 0.35s step-end;
  }

  .nothing-open,
  .workspace > .rail {
    display: none;
  }

  .side {
    top: auto;
    left: 0;
    width: 100%;
    height: 72%;
    border-radius: 18px 18px 0 0;
    transform: translateY(100%);
  }
}
</style>
