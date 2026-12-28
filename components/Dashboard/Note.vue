<template>
  <div>
    <div
      class="card tw-relative tw-w-full tw-h-[200px] tw-bg-[#14203B] tw-rounded-xl tw-border-[0.1px] tw-border-[rgba(255,255,255,0.1)]"
    >
      <div class="tw-overflow-hidden tw-m-6">
        <h1>
          {{
            note.title.length <= 30
              ? note.title || "Untitled"
              : note.title.slice(0, 30) + "..."
          }}
        </h1>
        <p class="tw-opacity-40 tw-w-full tw-text-sm tw-mt-6">
          {{
            note.content.length <= 55
              ? note.content
              : note.content.slice(0, 55) + "..."
          }}
        </p>

        <div
          class="bottom-content tw-flex tw-w-11/12 tw-justify-between tw-absolute tw-items-center tw-bottom-3"
        >
          <h4 class="tw-text-brand-primary tw-text-xs">
            {{ new Date(note.createdAt).toDateString() }}
            <span v-if="note.role !== 'owner'" class="tw-text-slate-300">
              <v-icon size="14" class="mx-1">mdi-account-multiple</v-icon
              >{{ note.ownerName }}
            </span>
            <v-icon
              v-else-if="note.isShared"
              size="14"
              class="ml-1"
              aria-label="Shared"
              >mdi-account-multiple</v-icon
            >
          </h4>
          <div class="action-btns">
            <v-btn
              @click="$emit('edit', note)"
              size="x-small"
              variant="text"
              icon
              :aria-label="note.role === 'viewer' ? 'Open' : 'Edit'"
            >
              <v-icon small>{{
                note.role === "viewer" ? "mdi-eye" : "mdi-pencil"
              }}</v-icon>
            </v-btn>
            <v-btn
              @click="$emit('share', note)"
              size="x-small"
              variant="text"
              icon
              aria-label="Share"
            >
              <v-icon small>mdi-share-variant</v-icon>
            </v-btn>
            <v-btn
              @click="$emit('delete', note)"
              size="x-small"
              variant="text"
              icon
              :aria-label="note.role === 'owner' ? 'Delete' : 'Leave'"
            >
              <v-icon small>{{
                note.role === "owner" ? "mdi-delete" : "mdi-exit-to-app"
              }}</v-icon>
            </v-btn>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
defineProps({
  note: {
    type: Object,
    default: () => ({}),
  },
});

const emit = defineEmits(["edit", "share", "delete"]);
</script>
<style lang="scss" scoped>
.card {
  transition: all 0.3s ease-in-out;

  &:hover .bottom-content .action-btns,
  &:focus-within .bottom-content .action-btns {
    opacity: 1;
    transition: all 0.3s ease-in-out;
  }

  .bottom-content {
    .action-btns {
      opacity: 0;
      transition: all 0.3s ease-in-out;
    }
  }
}

@media (hover: none) {
  .card .bottom-content .action-btns {
    opacity: 1;
  }
}
</style>
