<template>
  <nav
    v-glide
    aria-label="Notes"
    class="tw-flex tw-flex-col tw-overflow-y-auto tw-pb-4"
  >
    <div class="logo tw-pt-8 tw-pb-7 tw-text-center tw-text-xl tw-font-bold">
      <h1 class="tw-text-ink">
        Jot<span class="tw-text-brand-primary">Loom</span>
      </h1>
    </div>

    <div class="tw-px-4 tw-pb-3">
      <v-btn
        block
        rounded
        height="44"
        color="primary"
        prepend-icon="mdi-plus"
        @click="$emit('add-new')"
      >
        Add new note
      </v-btn>
    </div>

    <v-list bg-color="transparent" color="primary" nav>
      <v-list-item
        v-for="{ id, title, icon } in views"
        :key="id"
        :active="view === id"
        :prepend-icon="icon"
        :title="title"
        @click="$emit('select-view', id)"
      >
        <template #append>
          <span class="count">{{ counts.get(id) ?? 0 }}</span>
        </template>
      </v-list-item>
    </v-list>

    <div class="tw-flex tw-items-center tw-justify-between tw-pl-5 tw-pr-3">
      <h2 class="tw-text-xs tw-text-muted">Folders</h2>
      <v-btn
        icon="mdi-plus"
        size="small"
        variant="text"
        v-tooltip="'New folder'"
        aria-label="New folder"
        @click="$emit('new-folder')"
      />
    </div>
    <p v-if="!folders.length" class="tw-px-5 tw-text-xs tw-text-muted">
      Group notes that belong together. Only you see your folders.
    </p>
    <v-list v-else class="tw-pt-0" bg-color="transparent" color="primary" nav>
      <TransitionGroup name="items">
        <v-list-item
          v-for="folder in folders"
          :key="folder.id"
          class="folder"
          :active="view === folder.id"
          :title="folder.name"
          @click="$emit('select-view', folder.id)"
        >
          <template #prepend>
            <v-icon :color="folder.color" style="opacity: 1">mdi-folder</v-icon>
          </template>
          <template #append>
            <span class="count">{{ counts.get(folder.id) ?? 0 }}</span>
            <v-menu>
              <template #activator="{ props: activator }">
                <v-btn
                  v-bind="activator"
                  class="more"
                  icon="mdi-dots-vertical"
                  size="x-small"
                  variant="text"
                  v-tooltip="'Change or delete'"
                  :aria-label="`Options for ${folder.name}`"
                  @click.stop
                  @keydown.stop
                />
              </template>
              <v-list v-glide nav bg-color="menu" density="compact">
                <v-list-item
                  prepend-icon="mdi-pencil"
                  title="Change"
                  @click="$emit('edit-folder', folder)"
                />
                <v-list-item
                  prepend-icon="mdi-delete"
                  title="Delete"
                  @click="$emit('delete-folder', folder)"
                />
              </v-list>
            </v-menu>
          </template>
        </v-list-item>
      </TransitionGroup>
    </v-list>

    <template v-if="tags.length">
      <h2 class="tw-px-5 tw-pt-4 tw-text-xs tw-text-muted">Tags</h2>
      <TransitionGroup
        tag="div"
        name="items"
        class="tw-relative tw-flex tw-flex-wrap tw-gap-1.5 tw-px-4 tw-pt-3"
      >
        <v-chip
          v-for="name in tags"
          :key="name"
          size="small"
          tag="button"
          :variant="name === tag ? 'flat' : 'outlined'"
          :color="name === tag ? 'primary' : undefined"
          :aria-pressed="name === tag"
          @click="$emit('select-tag', name === tag ? '' : name)"
        >
          {{ name }}
        </v-chip>
      </TransitionGroup>
    </template>

    <div class="tw-mt-auto tw-flex tw-justify-center tw-gap-3 tw-pt-8">
      <ThemeToggle />
      <v-btn
        v-tooltip="'Log out'"
        color="primary"
        icon="mdi-logout"
        aria-label="Log out"
        @click="$emit('logout')"
      />
    </div>
  </nav>
</template>

<script setup lang="ts">
import type { Folder } from "~/lib/notes/library";

defineProps<{
  view: string;
  tag: string;
  tags: string[];
  /** How many notes each view and folder has. */
  counts: Map<string, number>;
}>();
defineEmits<{
  "add-new": [];
  "select-view": [string];
  "select-tag": [string];
  "new-folder": [];
  "edit-folder": [Folder];
  "delete-folder": [Folder];
  logout: [];
}>();

const views = [
  { id: "all", title: "All notes", icon: "mdi-note-text-outline" },
  { id: "shared", title: "Shared with me", icon: "mdi-account-multiple" },
];
const { folders } = useLibrary();
</script>

<style scoped>
nav > * {
  flex: none;
}

.count {
  color: var(--soft);
  font-size: 12px;
}

.v-list {
  position: relative;
  color: var(--ink);
}

.v-list-item {
  transition:
    background-color 0.2s,
    color 0.2s;
}

.v-list :deep(.v-list-item__spacer) {
  width: 14px;
}

.v-list :deep(.v-list-item-title) {
  font-size: 14px;
}

.v-chip--variant-outlined {
  border-color: var(--line-strong);
  color: var(--text);
}

.more {
  margin-right: -8px;
}

@media (hover: hover) {
  .more {
    position: absolute;
    right: 12px;
    opacity: 0;
  }

  .folder .count {
    transition: opacity 0.2s;
  }

  .folder:hover .more,
  .more:focus-visible,
  .more[aria-expanded="true"] {
    opacity: 1;
  }

  .folder:hover .count,
  .folder:has(.more:focus-visible, .more[aria-expanded="true"]) .count {
    opacity: 0;
  }
}
</style>
