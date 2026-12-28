<template>
  <v-dialog v-model="isOpen" max-width="420px" @after-leave="$emit('close')">
    <form
      class="tw-w-full tw-rounded-xl tw-bg-dialog tw-px-6 tw-py-10 tw-text-ink"
      @submit.prevent="save"
    >
      <h1 class="fira tw-text-center tw-text-xl tw-font-semibold">
        {{ folder ? "Change folder" : "New folder" }}
      </h1>
      <v-text-field
        v-model="name"
        class="tw-mt-6"
        label="Name"
        autofocus
        :maxlength="MAX_FOLDER_NAME"
        hide-details
      />
      <div
        role="radiogroup"
        aria-label="Colour"
        class="tw-mt-5 tw-flex tw-justify-center tw-gap-3"
      >
        <label
          v-for="(option, i) in FOLDER_COLORS"
          :key="option"
          class="swatch"
          :style="{ background: option }"
        >
          <input
            v-model="color"
            type="radio"
            name="color"
            :value="option"
            :aria-label="COLOR_NAMES[i]"
          />
          <v-icon v-if="color === option" size="18" color="#0F172A">
            mdi-check
          </v-icon>
        </label>
      </div>
      <div class="tw-mt-8 tw-text-center">
        <v-btn
          rounded
          class="mr-3"
          color="primaryLight"
          @click="isOpen = false"
        >
          Cancel
        </v-btn>
        <v-btn rounded color="primary" type="submit" :disabled="!name.trim()">
          Save
        </v-btn>
      </div>
    </form>
  </v-dialog>
</template>

<script setup lang="ts">
import {
  type Folder,
  FOLDER_COLORS,
  type FolderLook,
  MAX_FOLDER_NAME,
} from "~/lib/notes/library";

const COLOR_NAMES = ["Cyan", "Yellow", "Violet", "Pink", "Green", "Orange"];

const props = defineProps<{ folder?: Folder }>();
const emit = defineEmits<{ close: []; save: [FolderLook] }>();

const { folders } = useLibrary();
const isOpen = ref(true);
const name = ref(props.folder?.name ?? "");
const color = ref(
  props.folder?.color ??
    FOLDER_COLORS[folders.value.length % FOLDER_COLORS.length]!,
);

function save() {
  const trimmed = name.value.trim();
  if (!trimmed || !isOpen.value) return;
  isOpen.value = false;
  emit("save", { name: trimmed, color: color.value });
}
</script>

<style scoped>
.swatch {
  display: grid;
  width: 34px;
  height: 34px;
  place-items: center;
  border-radius: 50%;
  cursor: pointer;
  transition: transform 0.2s var(--glide);
}

.swatch:hover {
  transform: scale(1.1);
}

.swatch:has(input:focus-visible) {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}

.swatch input {
  position: absolute;
  opacity: 0;
}
</style>
