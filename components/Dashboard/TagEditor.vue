<template>
  <TransitionGroup
    tag="div"
    name="items"
    class="tw-relative tw-flex tw-flex-wrap tw-items-center tw-gap-1.5"
  >
    <v-chip
      v-for="tag in tags"
      :key="tag"
      size="small"
      variant="outlined"
      closable
      :close-label="`Remove ${tag}`"
      @click:close="organize((library) => library.removeTag(noteId, tag))"
    >
      {{ tag }}
    </v-chip>
    <input
      v-if="isAdding"
      key="input"
      ref="field"
      v-model="text"
      class="tw-w-32 tw-rounded-full tw-border tw-border-brand-primary tw-px-3 tw-text-xs"
      aria-label="New tag"
      placeholder="New tag"
      list="known-tags"
      :maxlength="MAX_TAG"
      @keydown.enter.prevent="add"
      @keydown="addAtComma"
      @keydown.esc.stop="stop"
      @blur="finish"
    />
    <v-chip
      v-else
      key="add"
      class="add-tag"
      size="small"
      tag="button"
      variant="outlined"
      prepend-icon="mdi-plus"
      @click="start"
    >
      Tag
    </v-chip>
    <datalist id="known-tags" key="known">
      <option v-for="tag in others" :key="tag" :value="tag"></option>
    </datalist>
  </TransitionGroup>
</template>

<script setup lang="ts">
import { MAX_TAG } from "~/lib/notes/library";

const props = defineProps<{ noteId: string }>();

const { tagsOf, organize } = useLibrary();
const tags = computed(() => tagsOf.value.get(props.noteId) ?? []);
const others = computed(() =>
  [...new Set([...tagsOf.value.values()].flat())].filter(
    (tag) => !tags.value.includes(tag),
  ),
);

const isAdding = ref(false);
const text = ref("");
const field = ref<HTMLInputElement>();

async function start() {
  isAdding.value = true;
  await nextTick();
  field.value?.focus();
}

/** Leaves the field open for the next one. */
function add() {
  if (!text.value.trim()) return stop();
  organize((library) => library.addTag(props.noteId, text.value));
  text.value = "";
}

function addAtComma(event: KeyboardEvent) {
  if (event.key !== ",") return;
  event.preventDefault();
  add();
}

function stop() {
  text.value = "";
  isAdding.value = false;
}

function finish() {
  add();
  stop();
}
</script>

<style scoped>
input {
  height: 26px;
  outline: none;
}

.v-chip {
  border-color: rgba(255, 255, 255, 0.25);
  color: #dbe4f0;
}

.add-tag {
  color: #a3b1c6;
}
</style>
