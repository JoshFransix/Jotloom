<template>
  <v-main>
    <Workspace v-if="hasUser" />
  </v-main>
</template>

<script setup lang="ts">
import Workspace from "~/components/Dashboard/Workspace.vue";

definePageMeta({
  middleware: ["auth"],
});

const auth = useAuth();
// The session can end while this page is still loading. Not reactive, because
// logging out needs the workspace until the very end.
const hasUser = auth.isAuthenticated;

// When a session ends by itself, the notes stay for the next login.
watch(
  [() => auth.user, () => auth.logoutDialog],
  ([user, isLoggingOut]) => {
    if (!user && !isLoggingOut) void navigateTo("/auth?login");
  },
  { immediate: true },
);
</script>
