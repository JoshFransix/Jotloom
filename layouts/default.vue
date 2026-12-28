<template>
    <v-app class="body">
        <div>
            <slot />
        </div>
        <AppUpdate />
    </v-app>
</template>
<script setup>

// onMounted(() => {
//     if (process.browser) {
//         console.log('client', window)
//     } else {
//         console.log('server', window)
//     }
// })

</script>
<style lang="scss">
.body {
    background: var(--page) !important;
    color: var(--ink) !important;
    position: relative;
}

.v-overlay {
    .v-overlay__scrim {
        opacity: 1 !important;
        background: rgba(0, 15, 53, 0.1) !important;
        mix-blend-mode: normal;
        border-color: rgba(0, 15, 53, 0.1) !important;
    }

    &.v-overlay--active .v-overlay__scrim {
        backdrop-filter: blur(2px);
    }
}
</style>
  