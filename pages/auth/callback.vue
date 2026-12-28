<template>
  <div class="tw-flex tw-items-center tw-justify-center tw-h-screen">
    <div class="tw-text-center">
      <v-progress-circular
        indeterminate
        color="primary"
        size="64"
      ></v-progress-circular>
      <h2 class="tw-text-white tw-mt-4">Signing you in</h2>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  layout: "landing",
});

const { $api } = useNuxtApp();

onMounted(async () => {
  try {
    await $api.refresh();
    await navigateTo(pageAfterLogin(), { replace: true });
  } catch {
    await navigateTo("/auth?login&error=google_failed", { replace: true });
  }
});
</script>
