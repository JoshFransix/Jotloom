<template>
  <v-btn
    v-tooltip="label"
    :icon="icon"
    variant="text"
    :aria-label="label"
    @click="toggle"
  />
</template>

<script setup lang="ts">
const { icon, label, toggle } = useAppearance();
</script>
