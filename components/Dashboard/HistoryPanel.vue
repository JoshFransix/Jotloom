<template>
  <div>
    <p v-if="problem" role="alert" class="tw-mb-4 tw-text-sm tw-text-removed">
      {{ problem }}
    </p>
    <p v-if="noteVersion === 0" class="tw-text-sm tw-text-muted">
      The history starts as soon as this note is saved to your account.
    </p>
    <v-skeleton-loader
      v-else-if="!versions && !problem"
      color="transparent"
      type="list-item-two-line@4"
    />
    <p v-else-if="versions?.length === 0" class="tw-text-sm tw-text-muted">
      Nothing has been written yet.
    </p>

    <Transition name="rise">
      <div v-if="versions">
        <section v-for="{ day, entries } in days" :key="day" class="tw-mb-5">
          <h3 class="tw-text-xs tw-text-muted">{{ day }}</h3>
          <TransitionGroup tag="ol" name="items" class="tw-relative tw-mt-2">
            <li v-for="version in entries" :key="version.id" class="entry">
              <button
                type="button"
                class="opener"
                :aria-current="version.id === openId"
                @click="$emit('open', version)"
              >
                <span class="tw-flex tw-items-baseline tw-gap-2">
                  <time
                    class="tw-text-sm tw-font-semibold"
                    :datetime="new Date(version.time).toISOString()"
                    >{{ timeOf(version.time) }}</time
                  >
                  <span
                    v-if="version === versions[0]"
                    class="tw-text-xs tw-text-brand-primary"
                    >Latest</span
                  >
                </span>
                <span
                  class="tw-mt-0.5 tw-block tw-truncate tw-text-xs tw-text-muted"
                  >{{ authorsOf(version, myId) }}</span
                >
                <span class="tw-mt-1 tw-flex tw-gap-3 tw-text-xs">
                  <span v-if="version.added" class="tw-text-added"
                    >{{ countOf(version.added) }} added</span
                  >
                  <span v-if="version.removed" class="tw-text-removed"
                    >{{ countOf(version.removed) }} removed</span
                  >
                  <span
                    v-if="!version.added && !version.removed"
                    class="tw-text-muted"
                    >{{ smallChange(version) }}</span
                  >
                </span>
              </button>
            </li>
          </TransitionGroup>
        </section>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { authorsOf, type Version } from "~/lib/notes/history";
import { dayName, timeOf } from "~/lib/notes/when";

const props = defineProps<{
  noteId: string;
  noteVersion: number;
  /** The version that is open. */
  openId?: number;
}>();
defineEmits<{ open: [Version] }>();

const myId = useAuth().user?.id;
const { versions, problem } = useHistory(props.noteId, () => props.noteVersion);

const days = computed(() => {
  const groups = new Map<string, Version[]>();
  for (const version of versions.value ?? []) {
    const day = dayName(version.time);
    const entries = groups.get(day);
    if (entries) entries.push(version);
    else groups.set(day, [version]);
  }
  return [...groups].map(([day, entries]) => ({ day, entries }));
});

const countOf = (words: number) => (words === 1 ? "1 word" : `${words} words`);
const smallChange = ({ changes }: Version) =>
  changes.title.some(({ kind }) => kind !== "same")
    ? "Title changed"
    : "Spacing changed";
</script>

<style scoped>
/* A line down the side, with a dot for each version. */
.entry {
  position: relative;
  width: 100%;
  padding: 0 0 6px 18px;
}

.entry::before {
  content: "";
  position: absolute;
  top: 24px;
  bottom: -8px;
  left: 4px;
  width: 1px;
  background: var(--line);
}

.entry:last-child::before {
  display: none;
}

.entry::after {
  content: "";
  position: absolute;
  top: 15px;
  left: 0;
  width: 9px;
  height: 9px;
  border: 2px solid var(--accent);
  border-radius: 50%;
  transition: background-color 0.3s ease-in-out;
}

.entry:has([aria-current="true"])::after {
  background: var(--accent);
}

.opener {
  display: block;
  width: 100%;
  padding: 9px 12px;
  border: 1px solid transparent;
  border-radius: 12px;
  text-align: left;
  transition:
    background-color 0.3s ease-in-out,
    border-color 0.3s ease-in-out;
}

.opener:hover,
.opener[aria-current="true"] {
  background: var(--raised);
}

.opener[aria-current="true"] {
  border-color: var(--accent);
}

.opener:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
</style>
