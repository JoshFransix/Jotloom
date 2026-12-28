<template>
  <article class="card" :class="{ open: isOpen }">
    <h3 class="tw-truncate tw-text-sm tw-font-semibold">
      <button
        type="button"
        class="opener"
        :aria-current="isOpen"
        @click="$emit('open')"
      >
        {{ note.title || "Untitled" }}
      </button>
    </h3>
    <p class="text">{{ preview }}</p>
    <div class="tw-flex tw-h-5 tw-items-center tw-gap-2.5 tw-text-xs">
      <time
        class="tw-flex-none tw-text-brand-primary"
        :datetime="new Date(note.updatedAt).toISOString()"
        >{{ when(note.updatedAt) }}</time
      >
      <span v-if="folder" class="fact">
        <v-icon size="14" :color="folder.color">mdi-folder</v-icon>
        {{ folder.name }}
      </span>
      <span v-if="note.role !== 'owner' || note.isShared" class="fact">
        <v-icon size="14">mdi-account-multiple</v-icon>
        {{ note.role === "owner" ? "Shared" : note.ownerName }}
      </span>
    </div>

    <div class="action-btns">
      <v-btn
        icon="mdi-share-variant"
        size="x-small"
        variant="text"
        v-tooltip="'Share'"
        aria-label="Share"
        @click="$emit('share')"
      />
      <v-btn
        :icon="note.role === 'owner' ? 'mdi-delete' : 'mdi-exit-to-app'"
        size="x-small"
        variant="text"
        v-tooltip="note.role === 'owner' ? 'Delete' : 'Leave'"
        :aria-label="note.role === 'owner' ? 'Delete' : 'Leave'"
        @click="$emit('delete')"
      />
    </div>
  </article>
</template>

<script setup lang="ts">
import type { NoteRecord } from "~/lib/notes/database";
import type { Folder } from "~/lib/notes/library";
import { when } from "~/lib/notes/when";

const props = defineProps<{
  note: NoteRecord;
  folder?: Folder;
  isOpen: boolean;
}>();
defineEmits<{ open: []; share: []; delete: [] }>();

const preview = computed(
  () => props.note.content.slice(0, 160).trim() || "Nothing written yet",
);
</script>

<style scoped>
.card {
  position: relative;
  width: 100%;
  padding: 13px 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--panel);
  transition:
    background-color 0.3s ease-in-out,
    border-color 0.3s ease-in-out;
}

.card:hover,
.card.open {
  background: var(--raised);
}

.card.open {
  border-color: var(--accent);
}

/* The whole card opens the note, without buttons inside of a button. */
.opener::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 12px;
}

.opener:focus-visible {
  outline: none;
}

.opener:focus-visible::after {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.text {
  display: -webkit-box;
  height: 38px;
  margin: 3px 0 9px;
  overflow: hidden;
  color: var(--soft);
  font-size: 12.5px;
  line-height: 19px;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.fact {
  overflow: hidden;
  color: var(--soft);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.fact .v-icon {
  vertical-align: -2px;
}

.action-btns {
  position: absolute;
  right: 6px;
  bottom: 6px;
  background: var(--raised);
  border-radius: 8px;
  opacity: 0;
  transition: opacity 0.3s ease-in-out;
}

.card:hover .action-btns,
.action-btns:focus-within {
  opacity: 1;
}

/* An open note has the same buttons. */
@media (hover: none) {
  .action-btns {
    display: none;
  }
}

@media (max-width: 767px) {
  .card.open {
    border-color: var(--line);
    background: var(--panel);
  }
}
</style>
