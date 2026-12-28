<template>
  <v-menu location="bottom end">
    <template #activator="{ props: activator }">
      <v-btn
        v-bind="activator"
        class="role"
        append-icon="mdi-chevron-down"
        size="small"
        rounded="lg"
        variant="tonal"
        :disabled="isBusy"
        :aria-label="`${current.title}. Change what ${name} can do`"
      >
        {{ current.title }}
      </v-btn>
    </template>
    <v-list
      v-glide
      nav
      bg-color="menu"
      density="compact"
      rounded="lg"
      width="250"
    >
      <v-list-item
        v-for="option in options"
        :key="option.role"
        :active="option.role === role"
        :prepend-icon="option.icon"
        :title="option.title"
        :subtitle="option.detail"
        @click="choose(option.role)"
      >
        <template v-if="option.role === role" #append>
          <v-icon color="primary" size="18">mdi-check</v-icon>
        </template>
      </v-list-item>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import type { InvitedRole } from "~/composables/useSharing";

const props = defineProps<{
  role: InvitedRole;
  /** Whose role it is. */
  name: string;
  isBusy: boolean;
}>();
const emit = defineEmits<{ change: [InvitedRole] }>();

const options: {
  role: InvitedRole;
  title: string;
  detail: string;
  icon: string;
}[] = [
  {
    role: "editor",
    title: "Can edit",
    detail: "Write in the note",
    icon: "mdi-pencil",
  },
  {
    role: "viewer",
    title: "Can view",
    detail: "Only read the note",
    icon: "mdi-eye",
  },
];
const current = computed(
  () => options.find(({ role }) => role === props.role)!,
);

function choose(role: InvitedRole) {
  if (role !== props.role) emit("change", role);
}
</script>

<style scoped>
.role {
  padding: 0 8px;
  letter-spacing: normal;
}
</style>
