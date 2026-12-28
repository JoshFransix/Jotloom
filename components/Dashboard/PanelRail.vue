<template>
  <nav
    v-glide="{ items: '.opener', active: '.opener[aria-expanded=true]' }"
    aria-label="About this note"
    class="rail tw-bg-panel"
  >
    <button
      v-for="{ value, label, icon } in tabs"
      :key="value"
      type="button"
      class="opener"
      :aria-expanded="openTab === value"
      @click="$emit('open', value)"
    >
      <v-icon size="22">{{ icon }}</v-icon>
      {{ label }}
    </button>
  </nav>
</template>

<script setup lang="ts">
import type { PanelTab } from "~/components/Dashboard/SidePanel.vue";

const props = defineProps<{
  openTab: PanelTab | null;
  canSeeHistory: boolean;
}>();
defineEmits<{ open: [PanelTab] }>();

const tabs = computed(() => {
  const people = {
    value: "people" as const,
    label: "People",
    icon: "mdi-account-multiple",
  };
  const history = {
    value: "history" as const,
    label: "History",
    icon: "mdi-history",
  };
  return props.canSeeHistory ? [people, history] : [people];
});
</script>

<style scoped>
.rail {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 6px;
  border-left: 1px solid var(--line);
}

.opener {
  display: grid;
  width: 60px;
  height: 58px;
  place-content: center;
  place-items: center;
  gap: 3px;
  border-radius: 12px;
  color: var(--muted);
  font-size: 11px;
  transition: color 0.2s;
}

.opener:hover,
.opener[aria-expanded="true"] {
  color: var(--accent);
}

.opener:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
</style>
