<template>
  <section aria-label="About this note" class="tw-flex tw-flex-col tw-text-ink">
    <header
      class="tw-flex tw-min-h-[64px] tw-items-center tw-justify-between tw-border-b tw-border-line tw-pl-2 tw-pr-2"
    >
      <v-tabs
        v-if="canSeeHistory"
        :model-value="tab"
        color="primary"
        height="63"
        @update:model-value="$emit('update:tab', $event as PanelTab)"
      >
        <v-tab
          v-for="{ value, label } in tabs"
          :id="`${value}-tab`"
          :key="value"
          :value="value"
          :aria-controls="`${value}-panel`"
          min-width="0"
          >{{ label }}</v-tab
        >
      </v-tabs>
      <h2 v-else class="tw-pl-2 tw-text-brand-primary">People</h2>
      <v-btn
        icon="mdi-close"
        size="small"
        variant="text"
        v-tooltip:bottom="'Close'"
        aria-label="Close"
        @click="$emit('close')"
      />
    </header>

    <Transition name="rise" mode="out-in">
      <div
        :id="`${shown}-panel`"
        :key="shown"
        class="tw-min-h-0 tw-flex-1 tw-overflow-y-auto tw-px-4 tw-py-4"
        :role="canSeeHistory ? 'tabpanel' : undefined"
        :aria-labelledby="canSeeHistory ? `${shown}-tab` : undefined"
      >
        <HistoryPanel
          v-if="shown === 'history'"
          :note-id="noteId"
          :note-version="noteVersion"
          :open-id="openVersionId"
          @open="$emit('open-version', $event)"
        />
        <PeoplePanel
          v-else
          :note-id="noteId"
          :is-on-server="noteVersion > 0"
          :peers="peers"
        />
      </div>
    </Transition>
  </section>
</template>

<script setup lang="ts">
import HistoryPanel from "~/components/Dashboard/HistoryPanel.vue";
import PeoplePanel from "~/components/Dashboard/PeoplePanel.vue";
import type { Version } from "~/lib/notes/history";
import type { Peer } from "~/lib/notes/live";

export type PanelTab = "people" | "history";

const props = defineProps<{
  noteId: string;
  /** 0 while the server does not know the note. */
  noteVersion: number;
  peers: Peer[];
  tab: PanelTab;
  canSeeHistory: boolean;
  openVersionId?: number;
}>();
defineEmits<{
  close: [];
  "update:tab": [PanelTab];
  "open-version": [Version];
}>();

const tabs: { value: PanelTab; label: string }[] = [
  { value: "people", label: "People" },
  { value: "history", label: "History" },
];
const shown = computed(() => (props.canSeeHistory ? props.tab : "people"));
</script>

<style scoped>
.v-tab {
  letter-spacing: normal;
  text-transform: none;
}
</style>
