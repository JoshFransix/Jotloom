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
    <span v-if="isAdding" key="input" class="tw-relative">
      <input
        ref="field"
        v-model="text"
        class="tw-w-40 tw-rounded-full tw-border tw-border-brand-primary tw-px-3 tw-text-xs"
        role="combobox"
        aria-label="New tag"
        aria-controls="known-tags"
        :aria-expanded="known.length > 0"
        :aria-activedescendant="
          known[chosen] ? `known-tag-${chosen}` : undefined
        "
        placeholder="New tag"
        autocomplete="off"
        :maxlength="MAX_TAG"
        @keydown.enter.prevent="add(known[chosen])"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown="addAtComma"
        @keydown.esc.stop="stop"
        @blur="finish"
      />
      <Transition name="rise">
        <ul
          v-show="known.length"
          v-glide="{ active: 'li[aria-selected=true]' }"
          id="known-tags"
          role="listbox"
          aria-label="Your tags"
          class="known"
        >
          <li
            v-for="(tag, i) in known"
            :id="`known-tag-${i}`"
            :key="tag"
            role="option"
            :aria-selected="i === chosen"
            @pointermove="chosen = i"
            @pointerdown.prevent
            @click="add(tag)"
          >
            {{ tag }}
          </li>
        </ul>
      </Transition>
    </span>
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
  </TransitionGroup>
</template>

<script setup lang="ts">
import { MAX_TAG } from "~/lib/notes/library";

const props = defineProps<{ noteId: string }>();

const { tagsOf, organize } = useLibrary();
const tags = computed(() => tagsOf.value.get(props.noteId) ?? []);

const isAdding = ref(false);
const text = ref("");
/** Tags from other notes that fit what is typed. */
const known = computed(() => {
  const typed = text.value.trim().toLowerCase();
  return [...new Set([...tagsOf.value.values()].flat())]
    .filter(
      (tag) => !tags.value.includes(tag) && tag.toLowerCase().includes(typed),
    )
    .sort()
    .slice(0, 6);
});
const chosen = ref(-1);
watch(text, () => (chosen.value = -1));

function move(by: number) {
  const count = known.value.length;
  if (count === 0) return;
  chosen.value =
    chosen.value < 0 && by < 0
      ? count - 1
      : (chosen.value + by + count) % count;
}
const field = ref<HTMLInputElement>();

async function start() {
  isAdding.value = true;
  await nextTick();
  field.value?.focus();
}

/** Leaves the field open for the next one. */
function add(tag = text.value) {
  if (!tag.trim()) return stop();
  organize((library) => library.addTag(props.noteId, tag));
  text.value = "";
  chosen.value = -1;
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
  border-style: solid;
  outline: none;
}

.known {
  position: absolute;
  z-index: 3;
  top: calc(100% + 6px);
  left: 0;
  width: 100%;
  padding: 5px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--raised);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
  font-size: 12.5px;
}

.known li {
  padding: 7px 9px;
  overflow: hidden;
  border-radius: 8px;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}

.known li[aria-selected="true"] {
  color: var(--accent);
}

.v-chip {
  border-color: var(--line-strong);
  color: var(--text);
}

.add-tag {
  color: var(--soft);
}
</style>
