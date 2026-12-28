<template>
  <v-dialog :model-value="true" persistent max-width="500px">
    <div
      class="tw-w-full tw-rounded-xl tw-bg-slate-700 tw-px-6 tw-py-12 tw-text-center tw-text-white"
    >
      <h1 class="fira tw-text-xl tw-font-semibold sm:tw-text-sm">
        {{ title }}
      </h1>
      <p class="tw-mt-4 tw-text-sm">{{ question }}</p>
      <p v-if="detail" class="tw-mt-3 tw-text-xs tw-text-slate-300">
        {{ detail }}
      </p>
      <div class="tw-mt-8">
        <v-btn
          rounded
          class="mr-3"
          color="primaryLight"
          @click="$emit('close')"
        >
          Go back
        </v-btn>
        <v-btn
          rounded
          color="primary"
          :loading="isBusy"
          @click="$emit('confirm')"
        >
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
defineEmits<{ close: []; confirm: [] }>();
</script>
