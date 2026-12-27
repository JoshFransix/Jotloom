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
        {{ isNew ? "Add new note" : "Edit note" }}
      </h1>
      <div class="tw-text-center tw-mt-4">
        <v-text-field
          v-model="title"
          :disabled="!isReady"
          :autofocus="isNew"
          type="text"
          label="Title"
          maxlength="200"
        ></v-text-field>
        <v-textarea
          v-model="content"
          :disabled="!isReady"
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
          @click:append-inner="toggleDictation"
        ></v-textarea>
        <p
          role="status"
          class="tw-mt-4 tw-text-xs"
          :class="isBroken ? 'tw-text-red-300' : 'tw-text-slate-300'"
        >
          {{ status }}
        </p>
        <v-btn rounded color="primary" class="mt-4" @click="$emit('close')">
          Done
        </v-btn>
      </div>
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
const props = defineProps<{ noteId: string; isNew: boolean }>();
const emit = defineEmits<{ close: []; deleted: [] }>();

const { $sync } = useNuxtApp();

const { title, content, isReady, saveState, hasFailed, isDeleted } =
  useNoteEditor(props.noteId);

watch(isDeleted, () => emit("deleted"));

const isBroken = computed(
  () => hasFailed.value || saveState.value === "failed",
);
const status = computed(() => {
  if (hasFailed.value) return "This note could not be opened. Please reload.";
  if (saveState.value === "failed") {
    return "Not saved. Your device may be out of space.";
  }
  if (saveState.value === "saving") return "Saving";
  if (props.isNew && !title.value && !content.value) return "Saves as you type";
  return $sync.pending.value === 0 && $sync.state.value === "synced"
    ? "Saved to your account"
    : "Saved on this device";
});

let before = "";
const {
  isSupported: canDictate,
  isRecording,
  toggle,
} = useDictation((text) => {
  content.value = before + text;
});

function toggleDictation() {
  if (!isRecording.value) {
    before = content.value.trimEnd();
    if (before) before += " ";
  }
  toggle();
}
</script>
