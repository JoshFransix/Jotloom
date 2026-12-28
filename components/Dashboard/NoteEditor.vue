<template>
  <section aria-label="Note" class="tw-flex tw-h-full tw-flex-col">
    <header class="bar tw-border-b tw-border-line">
      <v-btn
        class="back"
        icon="mdi-arrow-left"
        size="small"
        variant="text"
        v-tooltip:bottom="'Back to the list'"
        aria-label="Back to the list"
        @click="$emit('close')"
      />
      <v-menu>
        <template #activator="{ props: activator }">
          <v-btn
            v-bind="activator"
            v-tooltip:bottom="'Move to a folder'"
            class="tw-min-w-0"
            rounded
            variant="text"
          >
            <v-icon start size="18" :color="folder?.color">mdi-folder</v-icon>
            <span class="folder">{{ folder?.name ?? "No folder" }}</span>
            <v-icon end size="18">mdi-chevron-down</v-icon>
          </v-btn>
        </template>
        <v-list v-glide nav bg-color="menu" density="compact" max-height="320">
          <v-list-item
            title="No folder"
            :active="!folder"
            @click="moveTo(null)"
          />
          <v-list-item
            v-for="{ id, name, color } in folders"
            :key="id"
            :title="name"
            :active="folder?.id === id"
            @click="moveTo(id)"
          >
            <template #prepend>
              <v-icon :color="color" style="opacity: 1">mdi-folder</v-icon>
            </template>
          </v-list-item>
          <v-divider />
          <v-list-item
            prepend-icon="mdi-plus"
            title="New folder"
            @click="$emit('new-folder')"
          />
        </v-list>
      </v-menu>

      <TransitionGroup
        tag="div"
        name="items"
        class="tw-relative tw-ml-auto tw-flex tw-pr-2"
        aria-hidden="true"
      >
        <v-avatar
          v-for="peer in peers"
          :key="peer.id"
          class="peer"
          size="30"
          :color="colorOf(peer)"
          v-tooltip:bottom="`${nameOf(peer, myId)} is here`"
          >{{ peer.name[0]?.toUpperCase() }}</v-avatar
        >
      </TransitionGroup>
      <p role="status" class="presence tw-sr-only">
        <template v-if="peers.length"
          >Also here:
          {{ peers.map((peer) => nameOf(peer, myId)).join(", ") }}</template
        >
      </p>
      <v-btn
        v-if="!isReadOnly"
        class="past"
        icon="mdi-history"
        size="small"
        variant="text"
        v-tooltip:bottom="'History'"
        aria-label="History"
        :aria-expanded="openTab === 'history'"
        @click="$emit('history')"
      />
      <v-btn
        rounded
        class="share"
        color="primaryLight"
        aria-label="Share"
        :aria-expanded="openTab === 'people'"
        @click="$emit('share')"
      >
        <v-icon size="18">mdi-share-variant</v-icon>
        <span class="share-text">Share</span>
      </v-btn>
      <v-btn
        :icon="role === 'owner' ? 'mdi-delete' : 'mdi-exit-to-app'"
        size="small"
        variant="text"
        :disabled="!isStored"
        v-tooltip:bottom="role === 'owner' ? 'Delete note' : 'Leave note'"
        :aria-label="role === 'owner' ? 'Delete note' : 'Leave note'"
        @click="$emit('delete')"
      />
    </header>

    <div class="tw-relative tw-flex tw-min-h-0 tw-flex-1 tw-flex-col">
      <div
        class="tw-flex tw-min-h-0 tw-flex-1 tw-flex-col"
        :inert="version !== null"
        @compositionstart="note?.hold()"
        @compositionend="note?.release()"
        @keydown="undoOrRedo"
      >
        <div class="title sheet" :data-text="title">
          <textarea
            ref="titleField"
            v-model="titleLine"
            rows="1"
            :disabled="!isReady"
            :readonly="isReadOnly"
            aria-label="Title"
            placeholder="Title"
            maxlength="200"
            autocomplete="off"
            enterkeyhint="next"
            @beforeinput="leaveTitle"
          ></textarea>
        </div>
        <TagEditor
          class="sheet tw-flex-none tw-pb-5 tw-pt-2"
          :note-id="noteId"
        />
        <div class="tw-relative tw-min-h-0 tw-flex-1">
          <textarea
            ref="textarea"
            v-model="content"
            class="text sheet"
            :disabled="!isReady"
            :readonly="isReadOnly"
            aria-label="Note"
            placeholder="Start writing"
          ></textarea>
          <RemoteCarets
            :textarea="textarea"
            :note="note"
            :content="content"
            :peers="peers"
          />
        </div>
      </div>

      <footer
        class="bar foot tw-border-t tw-border-line"
        :inert="version !== null"
      >
        <p
          role="status"
          class="saved"
          :class="isBroken ? 'tw-text-removed' : 'tw-text-muted'"
        >
          <Transition name="fade" mode="out-in">
            <span :key="status">{{ status }}</span>
          </Transition>
        </p>
        <p class="tw-ml-auto tw-flex-none tw-text-muted">
          {{ words === 1 ? "1 word" : `${words} words` }}
        </p>
        <v-btn
          v-if="canDictate"
          :class="{ recording: isRecording }"
          :icon="isRecording ? 'mdi-stop' : 'mdi-microphone'"
          :color="isRecording ? 'red' : 'primaryLight'"
          size="small"
          v-tooltip:top="isRecording ? 'Stop' : 'Write by speaking'"
          :aria-label="isRecording ? 'Stop speaking' : 'Speak'"
          @click="toggleDictation"
        />
      </footer>
      <Transition name="rise">
        <VersionView
          v-if="version"
          class="tw-absolute tw-inset-0"
          :version="version"
          :is-current="version.title === title && version.content === content"
          :is-restoring="isRestoring"
          :problem="restoreProblem"
          @close="$emit('close-version')"
          @restore="restore"
        />
      </Transition>
    </div>
  </section>
</template>

<script setup lang="ts">
import RemoteCarets from "~/components/Dashboard/RemoteCarets.vue";
import TagEditor from "~/components/Dashboard/TagEditor.vue";
import VersionView from "~/components/Dashboard/VersionView.vue";
import type { Anchor } from "~/lib/notes/document";
import type { Version } from "~/lib/notes/history";
import { colorOf, nameOf } from "~/lib/notes/people";
import type { PresentPeer } from "~/lib/notes/presence";
import type { PanelTab } from "~/components/Dashboard/SidePanel.vue";

const props = defineProps<{
  noteId: string;
  isNew: boolean;
  openTab: PanelTab | null;
  /** Shown instead of the note. */
  version: Version | null;
}>();
const emit = defineEmits<{
  close: [];
  share: [];
  history: [];
  "close-version": [];
  delete: [];
  "new-folder": [];
  peers: [PresentPeer[]];
}>();

const { $api, $sync } = useNuxtApp();
const myId = useAuth().user?.id;

const { folders, folderOf, organize } = useLibrary();
const folder = computed(() => folderOf.value.get(props.noteId));
const moveTo = (id: string | null) =>
  organize((library) => library.move(props.noteId, id));

const titleField = ref<HTMLTextAreaElement | null>(null);
const textarea = ref<HTMLTextAreaElement | null>(null);

const {
  note,
  title,
  content,
  isReady,
  isStored,
  isOnServer,
  isReadOnly,
  role,
  saveState,
  hasFailed,
} = useNoteEditor(props.noteId, (field) =>
  field === "title" ? titleField.value : textarea.value,
);
const { peers, shareCaret } = usePresence(
  props.noteId,
  note,
  isOnServer,
  () => textarea.value,
);

watch(peers, (present) => emit("peers", present));
onBeforeUnmount(() => emit("peers", []));

// The fields cannot take focus before the note is open.
watch(
  isReady,
  () => {
    if (props.isNew) titleField.value?.focus();
  },
  { flush: "post" },
);

/** The title wraps, but has no line breaks of its own. */
const titleLine = computed({
  get: () => title.value,
  set: (text) => (title.value = text.replace(/\n+/g, " ")),
});

function leaveTitle(event: Event) {
  if ((event as InputEvent).inputType !== "insertLineBreak") return;
  event.preventDefault();
  textarea.value?.focus();
}

const words = computed(() => content.value.match(/\S+/g)?.length ?? 0);

const isBroken = computed(
  () => hasFailed.value || saveState.value === "failed",
);
const status = computed(() => {
  if (hasFailed.value) return "This note could not be opened. Please reload.";
  if (isReadOnly.value) return "You can read this note, but not edit it";
  if (saveState.value === "failed") {
    return "Not saved. Your device may be out of space.";
  }
  if (saveState.value === "saving") return "Saving";
  if (props.isNew && !title.value && !content.value) return "Saves as you type";
  return $sync.pending.value === 0 && $sync.state.value === "synced"
    ? "Saved to your account"
    : "Saved on this device";
});

/** The browser's own undo would also take back what others wrote. */
function undoOrRedo(event: KeyboardEvent) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key !== "z" && key !== "y") return;
  event.preventDefault();
  if (isReadOnly.value) return;
  if (key === "y" || event.shiftKey) note.value?.redo();
  else note.value?.undo();
}

const isRestoring = ref(false);
const restoreProblem = ref("");
watch(
  () => props.version,
  (version) => {
    restoreProblem.value = "";
    if (version) stopDictation();
  },
);

/** An edit like any other, so nothing is lost and undo takes it back. */
async function restore() {
  const { version } = props;
  if (!version) return;
  isRestoring.value = true;
  restoreProblem.value = "";
  try {
    // What the note says now stays a version of its own.
    await $sync.flush();
    await $api.request(`/notes/${props.noteId}/history/close`, {
      method: "POST",
    });
  } catch {
    restoreProblem.value = "Connect to the internet to restore this version";
    return;
  } finally {
    isRestoring.value = false;
  }
  if (props.version !== version || isReadOnly.value) return;
  note.value?.together(() => {
    title.value = version.title;
    content.value = version.content;
  });
  emit("close-version");
}

let spokenAt: Anchor;
let spoken = "";
const {
  isSupported: hasDictation,
  isRecording,
  stop: stopDictation,
  toggle,
} = useDictation((text) => {
  const start = note.value?.indexOf("content", spokenAt);
  if (start == null) return;
  const rest = content.value.slice(start + spoken.length);
  content.value = content.value.slice(0, start) + text + rest;
  spoken = text;
});

const canDictate = computed(() => hasDictation && !isReadOnly.value);
watch(isReadOnly, (isNow) => {
  if (isNow) stopDictation();
});

function toggleDictation() {
  if (!isRecording.value && note.value) {
    if (/\S$/.test(content.value)) content.value += " ";
    spokenAt = note.value.anchorAt("content", content.value.length);
    spoken = "";
  }
  toggle();
}
</script>

<style scoped>
.bar {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 64px;
  padding: 0 16px;
}

.foot {
  gap: 14px;
  min-height: 52px;
  padding-bottom: env(safe-area-inset-bottom);
  font-size: 12px;
}

/* Wider screens have it next to the note. */
.back,
.past {
  display: none;
}

.folder {
  overflow: hidden;
  text-overflow: ellipsis;
}

.share-text {
  margin-left: 8px;
}

.peer {
  margin-left: -8px;
  border: 2px solid var(--page);
  color: #0f172a !important;
  font-size: 13px;
}

/* The scrollbar stays at the edge, and the text in the middle. */
.sheet {
  width: 100%;
  padding-right: max(32px, 50% - 348px);
  padding-left: max(32px, 50% - 348px);
}

/* An invisible copy of the title behind the field gives it its height. */
.title {
  display: grid;
  flex: none;
  grid-template-columns: minmax(0, 1fr);
  max-height: 40%;
  padding-top: 32px;
  overflow-y: auto;
  font-size: 28px;
  font-weight: 600;
  line-height: 1.35;
}

.title::after {
  content: attr(data-text) " ";
  visibility: hidden;
}

.title textarea,
.title::after {
  grid-area: 1 / 1;
  overflow-wrap: break-word;
  white-space: pre-wrap;
}

.title textarea {
  width: 100%;
  padding: 0;
  overflow: hidden;
  resize: none;
  outline: none;
  font: inherit;
}

.text {
  display: block;
  height: 100%;
  padding-bottom: 40px;
  resize: none;
  outline: none;
  color: var(--text);
  font-size: 16px;
  line-height: 1.75;
  overflow-wrap: break-word;
}

.title textarea::placeholder,
.text::placeholder {
  color: var(--placeholder);
}

.recording {
  animation: pulse 1.4s infinite;
}

@keyframes pulse {
  from {
    box-shadow: 0 0 0 0 rgba(244, 67, 54, 0.5);
  }

  to {
    box-shadow: 0 0 0 12px rgba(244, 67, 54, 0);
  }
}

@media (max-width: 767px) {
  .bar {
    padding-right: 8px;
    padding-left: 8px;
  }

  .foot {
    padding-left: 18px;
  }

  .back,
  .past {
    display: inline-grid;
  }

  .folder {
    max-width: 88px;
  }

  .sheet {
    padding-right: 18px;
    padding-left: 18px;
  }

  .title {
    padding-top: 22px;
    font-size: 23px;
  }
}

@media (max-width: 380px) {
  /* The panel behind the share button has it too. */
  .past {
    display: none;
  }

  .share {
    min-width: 44px;
    padding: 0;
  }

  .share-text {
    display: none;
  }
}
</style>
