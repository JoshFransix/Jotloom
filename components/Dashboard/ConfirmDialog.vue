<template>
  <v-dialog
    v-model="isOpen"
    persistent
    max-width="500px"
    @after-leave="$emit('close')"
  >
    <div
      class="tw-w-full tw-rounded-xl tw-bg-dialog tw-px-6 tw-py-12 tw-text-center tw-text-ink"
    >
      <h1 class="fira tw-text-xl tw-font-semibold sm:tw-text-sm">
        {{ title }}
      </h1>
      <p class="tw-mt-4 tw-text-sm">{{ question }}</p>
      <p v-if="detail" class="tw-mt-3 tw-text-xs tw-text-muted">
        {{ detail }}
      </p>
      <div class="tw-mt-8">
        <v-btn
          rounded
          class="mr-3"
          color="primaryLight"
          @click="isOpen = false"
        >
          Go back
        </v-btn>
        <v-btn rounded color="primary" :loading="isBusy" @click="confirm">
          Continue
        </v-btn>
      </div>
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
defineProps<{
  title: string;
  question: string;
  detail?: string;
  isBusy?: boolean;
}>();
const emit = defineEmits<{ close: []; confirm: [] }>();

const isOpen = ref(true);

function confirm() {
  if (isOpen.value) emit("confirm");
}

defineExpose({ close: () => (isOpen.value = false) });
</script>
