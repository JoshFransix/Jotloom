<template>
  <v-dialog
    :model-value="true"
    max-width="500px"
    scrollable
    @update:model-value="$emit('close')"
  >
    <div
      class="tw-rounded-xl tw-text-white tw-w-full tw-bg-slate-700 tw-mx-auto tw-py-12 tw-px-6 sm:tw-text-sm"
    >
      <h1 class="fira tw-font-semibold tw-text-center tw-text-xl sm:tw-text-sm">
        {{ isReadOnly ? "View note" : isNew ? "Add new note" : "Edit note" }}
      </h1>
      <p
        role="status"
        class="tw-min-h-[1.25rem] tw-mt-1 tw-text-center tw-text-xs tw-text-slate-300"
      >
        <template v-if="peers.length">
          Also here:
          <span v-for="peer in peers" :key="peer.id" class="tw-ml-2">
            <span
              class="tw-inline-block tw-w-2 tw-h-2 tw-rounded-full"
              :style="{ background: colorOf(peer) }"
            ></span>
            {{ nameOf(peer, myId) }}
          </span>
        </template>
      </p>
      <div
        class="tw-text-center tw-mt-4"
        @compositionstart="note?.hold()"
        @compositionend="note?.release()"
        @keydown="undoOrRedo"
      >
        <v-text-field
          ref="titleField"
          v-model="title"
          :disabled="!isReady"
          :readonly="isReadOnly"
          :autofocus="isNew"
          type="text"
          label="Title"
          maxlength="200"
        ></v-text-field>
        <div class="tw-relative">
          <v-textarea
            ref="contentField"
            v-model="content"
            :disabled="!isReady"
            :readonly="isReadOnly"
            persistent-hint
            :hint="
              canDictate ? 'Click the microphone to start or stop speaking' : ''
            "
            :append-inner-icon="
              !canDictate
                ? undefined
                : isRecording
                  ? 'mdi-stop-circle'
                  : 'mdi-microphone'
            "
            rows="8"
            label="Note"
            @input="shareCaret"
            @focusin="shareCaret"
            @focusout="shareCaret"
            @click:append-inner="toggleDictation"
          ></v-textarea>
          <RemoteCarets
            :textarea="textarea"
            :note="note"
            :content="content"
            :peers="peers"
          />
        </div>
        <p
          role="status"
          class="tw-mt-4 tw-text-xs"
          :class="isBroken ? 'tw-text-red-300' : 'tw-text-slate-300'"
        >
          {{ status }}
        </p>
        <div class="mt-4">
          <v-btn
            rounded
            class="mr-3"
            color="primaryLight"
            :disabled="!title && !content"
            @click="$emit('share')"
          >
            Share
          </v-btn>
          <v-btn rounded color="primary" @click="$emit('close')">Done</v-btn>
        </div>
      </div>
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
import type { ComponentPublicInstance } from "vue";
import RemoteCarets from "~/components/Dashboard/RemoteCarets.vue";
import type { Role } from "~/lib/notes/database";
import type { Anchor } from "~/lib/notes/document";
import { colorOf, nameOf } from "~/lib/notes/people";

const props = defineProps<{ noteId: string; isNew: boolean }>();
const emit = defineEmits<{ close: []; share: []; deleted: [Role] }>();

const { $sync } = useNuxtApp();
const myId = useAuth().user?.id;

const titleField = ref<ComponentPublicInstance>();
const contentField = ref<ComponentPublicInstance>();
const textarea = computed<HTMLTextAreaElement | null>(
  () => contentField.value?.$el.querySelector("textarea") ?? null,
);

const {
  note,
  title,
  content,
  isReady,
  isOnServer,
  isDeleted,
  isReadOnly,
  role,
  saveState,
  hasFailed,
} = useNoteEditor(props.noteId, (field) =>
  field === "title"
    ? (titleField.value?.$el.querySelector("input") ?? null)
    : textarea.value,
);
const { peers, shareCaret } = usePresence(
  props.noteId,
  note,
  isOnServer,
  () => textarea.value,
);

watch(isDeleted, () => emit("deleted", role.value));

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
