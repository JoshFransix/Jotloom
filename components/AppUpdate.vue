<template>
  <v-snackbar
    :model-value="$pwa?.needRefresh ?? false"
    :timeout="-1"
    color="primaryLight"
    location="bottom"
    position="fixed"
  >
    A new version of JotLoom is ready.
    <template #actions>
      <v-btn
        color="primary"
        variant="text"
        @click="$pwa?.updateServiceWorker()"
      >
        Reload
      </v-btn>
    </template>
  </v-snackbar>
</template>
