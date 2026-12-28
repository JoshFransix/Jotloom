<template>
    <v-app class="body">
        <slot />
        <AppUpdate />
    </v-app>
</template>
<style lang="scss">
.body {
    background: var(--page) !important;
    color: var(--ink) !important;
}
</style>
  