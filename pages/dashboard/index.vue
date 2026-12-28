<template>
  <v-main>
    <div class="tw-relative tw-transition-all">
      <div
        @click="sideNavOpened = false"
        :class="
          sideNavOpened
            ? 'tw-backdrop-blur-sm md:tw-translate-x-[0px]'
            : 'md:tw-translate-x-[-100%]'
        "
        class="tw-transition-all tw-fixed tw-top-0 tw-left-0 tw-h-full tw-z-50 md:tw-w-full"
      >
        <side-nav
          @add-new="addNote"
          @logout="logoutActive(true)"
          class="tw-w-[200px] tw-h-full tw-bg-brand-primary-light tw-transition-all tw-shadow-xl sm:tw-w-[270px]"
          :class="
            sideNavOpened
              ? 'md:tw-translate-x-[0px]'
              : 'md:tw-translate-x-[-200px] sm:tw-translate-x-[-270px]'
          "
        />
      </div>

      <div class="tw-hidden md:tw-block">
        <div class="tw-py-4 tw-bg-brand-primary-light">
          <div
            class="tw-w-11/12 tw-mx-auto tw-flex tw-justify-between tw-items-center"
          >
            <div class="logo tw-font-bold tw-text-xl sm:tw-text-base">
              <h1 class="tw-text-white">
                Jot<span class="tw-text-brand-primary">Loom</span><span></span>
              </h1>
            </div>
            <!-- User Avatar -->
            <user-avatar
              @logout="logoutActive(true)"
              class="tw-hidden md:tw-block"
            />
            <v-btn
              color="primary"
              @click.stop="sideNavOpened = !sideNavOpened"
              size="30"
              icon
            >
              <v-icon size="20"> mdi-menu</v-icon>
            </v-btn>
          </div>
        </div>
      </div>
      <div
        class="tw-text-white tw-w-full tw-relative tw-overflow-x-hidden tw-pl-[14.5rem] tw-pr-8 tw-pt-8 md:tw-pl-3 md:tw-pr-3"
      >
        <div class="tw-flex tw-items-center tw-justify-between tw-w-full">
          <div class="left">
            <h1 class="tw-text-xl lg:tw-text-base">Dashboard</h1>
          </div>

          <div class="right tw-items-center tw-flex tw-w-1/2 sm:tw-hidden">
            <v-text-field
              v-model="search"
              clearable
              rounded
              bg-color="primaryLight"
              density="compact"
              variant="solo"
              label="Search Notes"
              prepend-inner-icon="mdi-magnify"
              single-line
              hide-details
            ></v-text-field>
          </div>

          <!-- User Avatar -->
          <user-avatar @logout="logoutActive(true)" class="md:tw-hidden" />
        </div>
        <v-divider class="mt-4"></v-divider>
        <div class="tw-mt-9">
          <h1 class="tw-text-2xl md:tw-text-lg">
            Hello,
            <span class="tw-text-brand-primary"
              >{{ fullName.replace(/ .*/, "") }}!</span
            >
          </h1>
          <h3 role="status" class="tw-opacity-50 tw-text-sm tw-mt-2">
            {{ syncText }}
          </h3>
        </div>

        <!-- Notes -->
        <div v-if="isLoading || isFetching">
          <div class="tw-mt-8 tw-grid grid-set tw-gap-4">
            <v-skeleton-loader
              v-for="n in 8"
              :key="n"
              class="rounded-lg"
              color="primaryLight"
              max-width="100%"
              type="card"
            ></v-skeleton-loader>
          </div>
        </div>
        <div v-else class="">
          <Notes
            @edit-note="editNote"
            @share-note="sharing = $event.id"
            @delete-note="openDelete"
            :allNotes="filteredNotes"
          />
        </div>

        <NoteEditor
          v-if="editing"
          :key="editing.id"
          :note-id="editing.id"
          :is-new="editing.isNew"
          @close="editing = null"
          @share="sharing = editing.id"
          @deleted="closeDeleted"
        />

        <ShareDialog
          v-if="sharing"
          :key="sharing"
          :note-id="sharing"
          @close="sharing = null"
        />

        <!-- Delete note dialog -->
        <v-dialog
          persistent
          v-model="deleteNoteDialog"
          max-width="500px"
          scrollable
        >
          <div
            class="tw-rounded-xl tw-text-white tw-w-full tw-bg-slate-700 tw-mx-auto tw-py-12 tw-px-6 sm:tw-text-sm"
          >
            <h1
              class="fira tw-font-semibold tw-text-center tw-text-xl sm:tw-text-sm"
            >
              {{ isMine ? "Delete Note" : "Leave Note" }}
            </h1>
            <div class="tw-text-center tw-mt-4">
              <h3 class="tw-text-sm">
                {{
                  isMine
                    ? "Are you sure you want to delete this note?"
                    : "Are you sure you want to leave this note?"
                }}
              </h3>
              <p
                v-if="!isMine || noteToDelete?.isShared"
                class="tw-text-xs tw-mt-3 tw-text-slate-300"
              >
                {{
                  isMine
                    ? "It will be gone for everyone it is shared with."
                    : "It goes from your list only. You can come back through a link."
                }}
              </p>
              <div class="tw-mt-8">
                <v-btn
                  rounded
                  class="mr-3"
                  color="primaryLight"
                  @click="deleteNoteDialog = false"
                  depressed
                  >Go back</v-btn
                >
                <v-btn
                  :loading="isDeleting"
                  @click="deleteNote"
                  rounded
                  color="primary"
                  depressed
                  >Continue</v-btn
                >
              </div>
            </div>
          </div>
        </v-dialog>

        <!-- Logout dialog -->
        <Logout @close-dialog="logoutActive(false)" />

        <!-- Snackbar -->
        <v-snackbar
          v-model="snackbar"
          :color="alertColor"
          location="top"
          position="fixed"
        >
          {{ alertText }}

          <template v-slot:actions>
            <v-btn icon color="red" variant="text" @click="snackbar = false">
              <v-icon>mdi-close</v-icon>
            </v-btn>
          </template>
        </v-snackbar>
      </div>
    </div>
  </v-main>
</template>
<script setup>
import Notes from "~/components/Dashboard/Notes.vue";
import NoteEditor from "~/components/Dashboard/NoteEditor.vue";
import ShareDialog from "~/components/Dashboard/ShareDialog.vue";
import SideNav from "~/components/Nav/SideNav.vue";
import Logout from "~/components/Logout.vue";
import UserAvatar from "~/components/Dashboard/UserAvatar.vue";

definePageMeta({
  middleware: ["auth"],
});

const authStore = useAuth();
const { notes, isLoading, hasFailed, removeNote } = useNotes();
const isOnline = useOnline();
const { $sync } = useNuxtApp();

const user = computed(() => authStore.getUser);
const fullName = computed(() => user.value?.full_name || "User");

const sideNavOpened = ref(false);

const search = ref("");
const snackbar = ref(false);
const alertText = ref("");
const alertColor = ref("info");
const editing = ref(null);
const sharing = ref(null);
const deleteNoteDialog = ref(false);
const noteToDelete = ref(null);
const isDeleting = ref(false);
const isMine = computed(() => noteToDelete.value?.role === "owner");

const logoutActive = (value) => {
  authStore.SET_LOGOUT(value);
};

const showError = (text) => {
  alertText.value = text;
  alertColor.value = "red";
  snackbar.value = true;
};

watch(hasFailed, () =>
  showError("Your notes could not be read from this device"),
);

const addNote = () => {
  // Asks the browser not to clear the notes when the device runs low on space.
  void navigator.storage?.persist?.();
  sideNavOpened.value = false;
  editing.value = { id: crypto.randomUUID(), isNew: true };
};

const editNote = (note) => {
  editing.value = { id: note.id, isNew: false };
};

const closeDeleted = (role) => {
  if (sharing.value === editing.value?.id) sharing.value = null;
  editing.value = null;
  showError(
    role === "owner"
      ? "This note was deleted somewhere else"
      : "This note was deleted, or is no longer shared with you",
  );
};

const openDelete = (note) => {
  noteToDelete.value = note;
  deleteNoteDialog.value = true;
};

const deleteNote = async () => {
  isDeleting.value = true;
  try {
    await removeNote(noteToDelete.value.id);
    deleteNoteDialog.value = false;
  } catch {
    showError(isMine.value ? "Failed to delete note" : "Failed to leave note");
  } finally {
    isDeleting.value = false;
  }
};

// Coming from an invite.
const route = useRoute();
watch(
  [notes, () => route.query.note],
  ([list, wanted]) => {
    if (!wanted || !list.some(({ id }) => id === wanted)) return;
    editing.value = { id: wanted, isNew: false };
    void navigateTo("/dashboard", { replace: true });
  },
  { immediate: true },
);

// The first time on a device there is nothing to show until the notes arrive.
const isFetching = computed(
  () => notes.value.length === 0 && $sync.state.value === "starting",
);

const syncText = computed(() => {
  const waiting = $sync.pending.value;
  const count = waiting === 1 ? "1 note" : `${waiting} notes`;
  if (!isOnline.value || $sync.state.value === "offline") {
    return waiting
      ? `You are offline. ${count} will sync when you are back.`
      : "You are offline. Your notes keep saving on this device.";
  }
  if ($sync.state.value === "too-long") {
    return "A note is too long to sync. It is only on this device.";
  }
  if ($sync.state.value === "failed") {
    return "Sync is not working right now. Your notes are safe on this device.";
  }
  return waiting || $sync.state.value === "starting"
    ? "Syncing your notes"
    : "All your notes are synced";
});

// The session ended by itself. The notes stay for the next login.
watch([user, () => authStore.logoutDialog], ([current, isLoggingOut]) => {
  if (!current && !isLoggingOut) navigateTo("/auth?login");
});

const filteredNotes = computed(() => {
  const wanted = search.value?.trim().toLowerCase();
  if (!wanted) return notes.value;
  return notes.value.filter(({ title, content, createdAt }) =>
    [title, content, new Date(createdAt).toDateString()].some((text) =>
      text.toLowerCase().includes(wanted),
    ),
  );
});
</script>
