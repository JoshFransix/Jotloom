<template>
  <section aria-label="Earlier version" class="version">
    <div class="about">
      <v-icon size="18" color="primary">mdi-history</v-icon>
      <p
        ref="heading"
        tabindex="-1"
        class="tw-min-w-0 tw-flex-1 tw-outline-none"
      >
        <span class="tw-font-semibold">{{ dateOf(version.time) }}</span>
        <span class="tw-ml-2 tw-text-muted">{{
          authorsOf(version, myId)
        }}</span>
      </p>
      <v-switch
        v-model="showsChanges"
        label="Changes"
        color="primary"
        density="compact"
        hide-details
      />
    </div>

    <Transition name="fade" mode="out-in">
      <div :key="`${version.id} ${showsChanges}`" class="paper">
        <h2 class="title">
          <template v-if="version.title || showsChanges">
            <component
              :is="tagOf[piece.kind]"
              v-for="(piece, n) in pieces.title"
              :key="n"
              >{{ piece.text }}</component
            >
          </template>
          <template v-else>Untitled</template>
        </h2>
        <p class="text">
          <component
            :is="tagOf[piece.kind]"
            v-for="(piece, n) in pieces.content"
            :key="n"
            >{{ piece.text }}</component
          >
        </p>
      </div>
    </Transition>

    <footer class="actions">
      <Transition name="fade">
        <p v-if="problem" role="alert" class="tw-w-full tw-text-removed">
          {{ problem }}
        </p>
      </Transition>
      <v-btn rounded color="primaryLight" @click="$emit('close')">
        Back to the note
      </v-btn>
      <v-btn
        rounded
        color="primary"
        :disabled="isCurrent"
        :loading="isRestoring"
        @click="$emit('restore')"
      >
        {{ isCurrent ? "This is the note now" : "Restore this version" }}
      </v-btn>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { authorsOf, type Piece, type Version } from "~/lib/notes/history";
import { dateOf } from "~/lib/notes/when";

const props = defineProps<{
  version: Version;
  /** The note says exactly this. */
  isCurrent: boolean;
  isRestoring: boolean;
  problem: string;
}>();
defineEmits<{ close: []; restore: [] }>();

const myId = useAuth().user?.id;
const tagOf: Record<Piece["kind"], string> = {
  same: "span",
  added: "ins",
  removed: "del",
};

const showsChanges = ref(true);
const pieces = computed(() => {
  const { title, content, changes } = props.version;
  if (showsChanges.value) return changes;
  const plain = (text: string): Piece[] => [{ text, kind: "same" }];
  return { title: plain(title), content: plain(content) };
});

const heading = ref<HTMLElement | null>(null);
watch(
  () => props.version.id,
  () => heading.value?.focus({ preventScroll: true }),
  { flush: "post" },
);
onMounted(() => heading.value?.focus({ preventScroll: true }));
</script>

<style scoped>
.version {
  display: flex;
  flex-direction: column;
  background: var(--page);
}

.about {
  display: flex;
  flex: none;
  align-items: center;
  gap: 10px;
  min-height: 52px;
  padding: 6px 20px;
  background: var(--panel);
  font-size: 13px;
}

.v-switch {
  flex: none;
}

:deep(.v-switch__track:not(.bg-primary)) {
  background: #94a3b8;
}

.paper {
  flex: 1;
  min-height: 0;
  padding: 32px max(32px, 50% - 348px) 40px;
  overflow-y: auto;
  overflow-wrap: break-word;
}

.title {
  margin-bottom: 20px;
  font-size: 28px;
  font-weight: 600;
  line-height: 1.35;
}

.text {
  color: var(--text);
  font-size: 16px;
  line-height: 1.75;
  white-space: pre-wrap;
}

ins {
  border-radius: 3px;
  background: var(--added-fill);
  color: var(--added-text);
  text-decoration: none;
}

del {
  border-radius: 3px;
  background: var(--removed-fill);
  color: var(--removed-text);
}

.actions {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 10px 16px calc(10px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--line);
  font-size: 13px;
}

@media (max-width: 767px) {
  .about {
    padding: 6px 18px;
  }

  .paper {
    padding: 22px 18px 32px;
  }

  .title {
    font-size: 23px;
  }

  .actions .v-btn {
    flex: 1;
    padding: 0 12px;
  }
}
</style>
