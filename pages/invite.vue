<template>
  <div
    class="tw-flex tw-min-h-screen tw-items-center tw-justify-center tw-px-4 tw-text-white"
  >
    <main
      class="tw-w-full tw-max-w-md tw-rounded-xl tw-bg-slate-700 tw-px-6 tw-py-12 tw-text-center"
    >
      <h1 class="tw-text-xl tw-font-bold">
        Jot<span class="tw-text-brand-primary">Loom</span>
      </h1>

      <template v-if="problem">
        <p role="alert" class="tw-mt-6">{{ problem }}</p>
        <v-btn class="mt-8" rounded color="primary" to="/dashboard">
          Go to my notes
        </v-btn>
      </template>

      <template v-else-if="!isLoggedIn">
        <p class="tw-mt-6">Someone shared a note with you.</p>
        <p class="tw-mt-2 tw-text-sm tw-text-slate-300">
          Log in or create an account to open it.
        </p>
        <div class="tw-mt-8">
          <v-btn
            rounded
            class="mr-3"
            color="primaryLight"
            @click="logIn('signup')"
          >
            Sign up
          </v-btn>
          <v-btn rounded color="primary" @click="logIn('login')">Log in</v-btn>
        </div>
      </template>

      <template v-else-if="invite">
        <p class="tw-mt-6">
          <strong>{{ invite.owner_name }}</strong> invited you to
          {{ invite.role === "editor" ? "write in" : "read" }} a note.
        </p>
        <v-btn
          class="mt-8"
          rounded
          color="primary"
          :loading="isJoining"
          @click="join"
        >
          Open note
        </v-btn>
      </template>

      <v-progress-circular v-else class="mt-8" indeterminate color="primary" />
    </main>
  </div>
</template>

<script setup lang="ts">
import type { Invite } from "~/composables/useSharing";
import { ApiError } from "~/lib/api-client";

definePageMeta({ layout: "landing" });

const { $sync } = useNuxtApp();
const auth = useAuth();
const route = useRoute();
const { getInvite, acceptInvite } = useSharing();

const token = computed(() => route.hash.slice(1));
const isLoggedIn = computed(() => auth.isAuthenticated);
const invite = ref<Invite>();
const problem = ref("");
const isJoining = ref(false);

const explain = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : "Connect to the internet to open this note";

watch(
  token,
  async (current) => {
    invite.value = undefined;
    problem.value = current ? "" : "This link is not complete";
    if (!current || !isLoggedIn.value) return;
    try {
      const found = await getInvite(current);
      if (current !== token.value) return;
      // Joining again is harmless, and the link may allow more than before.
      if (found.is_member) await join();
      else invite.value = found;
    } catch (error) {
      // Without a session the page asks to log in instead.
      if (isLoggedIn.value) problem.value = explain(error);
    }
  },
  { immediate: true },
);

function logIn(kind: "login" | "signup") {
  returnAfterLogin(route.fullPath);
  return navigateTo(`/auth?${kind}`);
}

async function join() {
  isJoining.value = true;
  try {
    const { note_id } = await acceptInvite(token.value);
    await $sync.refresh();
    await navigateTo(
      { path: "/dashboard", query: { note: note_id } },
      { replace: true },
    );
  } catch (error) {
    problem.value = explain(error);
  } finally {
    isJoining.value = false;
  }
}
</script>
