<template>
  <v-dialog
    v-model="isOpen"
    class="search"
    max-width="600px"
    @after-leave="$emit('close')"
  >
    <div class="tw-overflow-hidden tw-rounded-xl tw-bg-panel">
      <label class="tw-flex tw-items-center tw-gap-3 tw-px-4">
        <v-icon color="var(--soft)">mdi-magnify</v-icon>
        <input
          ref="field"
          v-model="query"
          type="search"
          role="combobox"
          aria-label="Search notes"
          aria-controls="search-results"
          aria-expanded="true"
          :aria-activedescendant="
            found.length ? `result-${current}` : undefined
          "
          placeholder="Search notes"
          autocomplete="off"
          @keydown.down.prevent="move(1)"
          @keydown.up.prevent="move(-1)"
          @keydown.enter.prevent="open(found[current])"
        />
      </label>
      <div
        id="search-results"
        ref="list"
        v-glide="{ active: '.result[aria-selected=true]' }"
        role="listbox"
        aria-label="Notes"
      >
        <div
          v-for="(note, i) in found"
          :id="`result-${i}`"
          :key="note.id"
          role="option"
          class="result"
          :aria-selected="i === current"
          @pointermove="current = i"
          @click="open(note)"
        >
          <div class="tw-flex tw-items-center tw-gap-2">
            <h3 class="tw-truncate tw-text-sm">
              <component
                :is="piece.isMatch ? 'mark' : 'span'"
                v-for="(piece, n) in mark(note.title || 'Untitled', query)"
                :key="n"
                >{{ piece.text }}</component
              >
            </h3>
            <span
              v-for="tag in tagsOf.get(note.id)"
              :key="tag"
              class="tw-flex-none tw-rounded-full tw-border tw-border-line-strong tw-px-2 tw-text-[11px] tw-text-muted"
              >{{ tag }}</span
            >
          </div>
          <p class="tw-truncate tw-text-xs tw-text-muted">
            <component
              :is="piece.isMatch ? 'mark' : 'span'"
              v-for="(piece, n) in mark(excerpt(note.content, query), query)"
              :key="n"
              >{{ piece.text }}</component
            >
          </p>
        </div>
        <p
          v-if="!found.length"
          class="tw-py-8 tw-text-center tw-text-sm tw-text-muted"
        >
          {{ query.trim() ? "Nothing matches that." : "No notes yet." }}
        </p>
      </div>
      <p class="tw-sr-only" role="status">
        {{ found.length === 1 ? "1 result" : `${found.length} results` }}
      </p>
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
import type { NoteRecord } from "~/lib/notes/database";
import { excerpt, findNotes, mark } from "~/lib/notes/search";

const MOST = 30;

const props = defineProps<{ notes: NoteRecord[] }>();
const emit = defineEmits<{ close: []; open: [NoteRecord] }>();

const { tagsOf } = useLibrary();
/** Closing takes a moment, and only then the dialog may be removed. */
const isOpen = ref(true);
const query = ref("");
const current = ref(0);
const list = ref<HTMLElement>();
const field = ref<HTMLInputElement>();
watch(field, (element) => element?.focus(), { flush: "post" });

const found = computed(() =>
  findNotes(props.notes, query.value, tagsOf.value).slice(0, MOST),
);
watch(query, () => (current.value = 0));

async function move(by: number) {
  const count = found.value.length;
  if (count === 0) return;
  current.value = (current.value + by + count) % count;
  await nextTick();
  list.value
    ?.querySelector("[aria-selected=true]")
    ?.scrollIntoView({ block: "nearest" });
}

function open(note?: NoteRecord) {
  if (!note || !isOpen.value) return;
  isOpen.value = false;
  emit("open", note);
}
</script>

<style scoped>
.search :deep(.v-overlay__content) {
  align-self: flex-start;
  margin-top: 12vh;
}

input {
  flex: 1;
  min-width: 0;
  height: 56px;
  outline: none;
  color: var(--ink);
  font-size: 16px;
}

input::-webkit-search-cancel-button {
  display: none;
}

#search-results {
  max-height: 50vh;
  padding: 8px;
  overflow-y: auto;
  border-top: 1px solid var(--line);
  color: var(--ink);
}

.result {
  padding: 10px 12px;
  border-radius: 8px;
  cursor: pointer;
}

mark {
  border-radius: 3px;
  background: rgba(47, 199, 222, 0.25);
  color: var(--marked);
}
</style>
