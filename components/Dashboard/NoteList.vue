<template>
  <section aria-label="Your notes" class="tw-flex tw-flex-col">
    <header class="tw-px-4 tw-pb-3 tw-pt-6">
      <div class="tw-flex tw-items-center tw-gap-2">
        <v-btn
          class="menu"
          icon="mdi-menu"
          size="small"
          variant="text"
          v-tooltip:bottom="'Folders and tags'"
          aria-label="Menu"
          @click="$emit('menu')"
        />
        <h1 class="tw-min-w-0 tw-flex-1 tw-truncate tw-text-xl">
          Hello,
          <span class="tw-text-brand-primary">{{ firstName }}!</span>
        </h1>
        <UserAvatar @logout="$emit('logout')" />
      </div>
      <p
        role="status"
        class="sync tw-mt-1 tw-min-h-[1rem] tw-text-xs tw-text-muted"
      >
        <Transition name="fade" mode="out-in">
          <span :key="syncText">{{ syncText }}</span>
        </Transition>
      </p>
      <button type="button" class="find" @click="$emit('search')">
        <v-icon size="20">mdi-magnify</v-icon>
        Search notes
        <kbd>{{ shortcut }}</kbd>
      </button>
    </header>

    <div
      class="tw-flex tw-justify-between tw-gap-3 tw-px-4 tw-pb-1.5 tw-text-xs tw-text-muted"
    >
      <h2 class="tw-truncate">{{ heading }}</h2>
      <span class="tw-flex-none">{{
        notes.length === 1 ? "1 note" : `${notes.length} notes`
      }}</span>
    </div>

    <div ref="scroller" class="scroller">
      <div v-if="isLoading" class="tw-grid tw-gap-2">
        <v-skeleton-loader
          v-for="n in 6"
          :key="n"
          class="rounded-lg"
          color="primaryLight"
          type="list-item-three-line"
        />
      </div>
      <template v-else>
        <TransitionGroup
          v-glide="{ items: '.card', active: '.card.open' }"
          tag="div"
          name="items"
          class="tw-relative tw-grid tw-grid-cols-1 tw-gap-2"
        >
          <Note
            v-for="note in shown"
            :key="note.id"
            :note="note"
            :folder="folderOf.get(note.id)"
            :is-open="note.id === openId"
            @open="$emit('open', note)"
            @share="$emit('share', note)"
            @delete="$emit('delete', note)"
          />
        </TransitionGroup>
        <p
          v-if="!notes.length"
          class="tw-px-4 tw-py-8 tw-text-center tw-text-sm tw-text-muted"
        >
          No notes here yet.
        </p>
        <div ref="end" class="tw-h-px"></div>
      </template>
    </div>

    <v-btn
      class="add"
      color="primary"
      icon="mdi-plus"
      size="56"
      aria-label="Add new note"
      @click="$emit('add-new')"
    />
  </section>
</template>

<script setup lang="ts">
import Note from "~/components/Dashboard/Note.vue";
import UserAvatar from "~/components/Dashboard/UserAvatar.vue";
import type { NoteRecord } from "~/lib/notes/database";

const PAGE = 40;

const props = defineProps<{
  notes: NoteRecord[];
  /** What the list is of. A new one starts at the top. */
  heading: string;
  openId: string;
  syncText: string;
  isLoading: boolean;
}>();
defineEmits<{
  open: [NoteRecord];
  share: [NoteRecord];
  delete: [NoteRecord];
  "add-new": [];
  search: [];
  menu: [];
  logout: [];
}>();

const { folderOf } = useLibrary();
const user = useAuth().user;
const firstName = (user?.full_name || "User").replace(/ .*/, "");
const shortcut = /Mac|iP(hone|ad)/.test(navigator.userAgent) ? "⌘ K" : "Ctrl K";

const scroller = ref<HTMLElement>();
const end = ref<HTMLElement>();
const limit = ref(PAGE);
const shown = computed(() => props.notes.slice(0, limit.value));

watch(
  () => props.heading,
  () => {
    limit.value = PAGE;
    scroller.value?.scrollTo(0, 0);
  },
);

let observer: IntersectionObserver | undefined;
watch(
  [end, shown],
  ([element]) => {
    observer?.disconnect();
    if (!element || shown.value.length === props.notes.length) return;
    observer = new IntersectionObserver(
      ([entry]) => {
        if (entry!.isIntersecting) limit.value += PAGE;
      },
      { root: scroller.value, rootMargin: "600px" },
    );
    observer.observe(element);
  },
  { flush: "post" },
);
onBeforeUnmount(() => observer?.disconnect());
</script>

<style scoped>
.find {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 42px;
  margin-top: 16px;
  padding: 0 14px;
  border-radius: 99px;
  background: var(--panel);
  color: var(--soft);
  font-size: 14px;
  transition: background-color 0.2s;
}

.find:hover {
  background: var(--raised);
}

.find:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

kbd {
  margin-left: auto;
  padding: 0 6px;
  border: 1px solid var(--line);
  border-radius: 5px;
  font: inherit;
  font-size: 11px;
}

.scroller {
  flex: 1;
  min-height: 0;
  padding: 4px 10px 24px;
  overflow-y: auto;
}

/* Cards are not see-through, so here the bubble lies on top. */
.scroller :deep(.bubble) {
  z-index: 1;
}

.menu,
.add {
  display: none;
}

@media (max-width: 1023px) {
  .menu {
    display: inline-grid;
    margin-left: -8px;
  }
}

@media (max-width: 767px) {
  .add {
    display: inline-grid;
    position: absolute;
    right: 18px;
    bottom: calc(20px + env(safe-area-inset-bottom));
  }

  .scroller {
    padding-bottom: 96px;
  }

  .scroller :deep(.bubble) {
    display: none;
  }
}

@media (hover: none) {
  kbd {
    display: none;
  }
}
</style>
