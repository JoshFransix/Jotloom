<template>
  <v-dialog
    :model-value="true"
    max-width="500px"
    scrollable
    @update:model-value="$emit('close')"
  >
    <div
      class="tw-rounded-xl tw-text-white tw-w-full tw-bg-slate-700 tw-mx-auto tw-py-10 tw-px-6 tw-overflow-y-auto"
    >
      <h1 class="fira tw-font-semibold tw-text-center tw-text-xl sm:tw-text-sm">
        Share note
      </h1>

      <p
        v-if="problem"
        role="alert"
        class="tw-mt-4 tw-text-center tw-text-sm tw-text-red-300"
      >
        {{ problem }}
      </p>
      <div v-if="!overview && !problem" class="tw-mt-8 tw-text-center">
        <v-progress-circular indeterminate color="primary" />
      </div>

      <template v-if="overview">
        <section v-if="isOwner" class="tw-mt-6">
          <h2 class="tw-text-sm tw-font-semibold">Links</h2>
          <p class="tw-mt-1 tw-text-xs tw-text-slate-300">
            For anyone with a JotLoom account. Turning a link off does not
            remove people who already joined.
          </p>
          <div
            v-for="{ role, label } in linkKinds"
            :key="role"
            class="tw-mt-2 tw-flex tw-items-center tw-justify-between tw-gap-3"
          >
            <v-switch
              :model-value="!!linkFor(role)"
              :label="label"
              :disabled="isBusy"
              color="primary"
              density="compact"
              hide-details
              @update:model-value="toggleLink(role, !!$event)"
            />
            <v-btn
              v-if="linkFor(role)"
              rounded
              size="small"
              color="primary"
              @click="copyLink(role)"
            >
              {{ copied === role ? "Copied" : "Copy link" }}
            </v-btn>
          </div>
        </section>

        <section class="tw-mt-6">
          <h2 class="tw-text-sm tw-font-semibold">People</h2>
          <ul class="tw-mt-2">
            <li
              v-for="member in overview.members"
              :key="member.user_id"
              class="tw-flex tw-items-center tw-gap-3 tw-py-2"
            >
              <v-avatar
                size="32"
                color="primary"
                :image="member.avatar_url ?? undefined"
              >
                <span v-if="!member.avatar_url">{{
                  member.name[0]?.toUpperCase()
                }}</span>
              </v-avatar>
              <span class="tw-flex-1 tw-min-w-0 tw-truncate tw-text-sm">
                {{ member.name }}{{ member.user_id === myId ? " (you)" : "" }}
              </span>
              <template v-if="isOwner && member.role !== 'owner'">
                <select
                  :value="member.role"
                  :disabled="isBusy"
                  :aria-label="`What ${member.name} can do`"
                  class="tw-rounded tw-bg-slate-600 tw-px-2 tw-py-1 tw-text-xs"
                  @change="changeRole(member, $event)"
                >
                  <option value="editor">Can edit</option>
                  <option value="viewer">Can view</option>
                </select>
                <v-btn
                  size="small"
                  variant="text"
                  :color="removing === member.user_id ? 'red' : undefined"
                  :disabled="isBusy"
                  :aria-label="`Remove ${member.name}`"
                  @click="remove(member)"
                >
                  {{ removing === member.user_id ? "Sure?" : "Remove" }}
                </v-btn>
              </template>
              <span v-else class="tw-text-xs tw-text-slate-300">
                {{ roleNames[member.role] }}
              </span>
            </li>
          </ul>
        </section>
      </template>

      <div class="tw-mt-6 tw-text-center">
        <v-btn rounded color="primary" @click="$emit('close')">Done</v-btn>
      </div>
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
import type {
  InvitedRole,
  Member,
  SharingOverview,
} from "~/composables/useSharing";
import { ApiError } from "~/lib/api-client";
import type { Role } from "~/lib/notes/database";

const props = defineProps<{ noteId: string }>();
defineEmits<{ close: [] }>();

const linkKinds: { role: InvitedRole; label: string }[] = [
  { role: "editor", label: "People with this link can edit" },
  { role: "viewer", label: "People with this link can view" },
];
const roleNames: Record<Role, string> = {
  owner: "Owner",
  editor: "Can edit",
  viewer: "Can view",
};

const { $live, $sync } = useNuxtApp();
const sharing = useSharing();
const myId = useAuth().user?.id;

const overview = ref<SharingOverview>();
const problem = ref("");
const isBusy = ref(false);
const copied = ref<InvitedRole>();
const removing = ref<string>();

const isOwner = computed(() => overview.value?.role === "owner");
const linkFor = (role: InvitedRole) =>
  overview.value?.links.find((link) => link.role === role);

async function attempt(task: () => Promise<unknown>) {
  isBusy.value = true;
  problem.value = "";
  try {
    await task();
    overview.value = await sharing.getOverview(props.noteId);
  } catch (error) {
    problem.value =
      error instanceof ApiError
        ? error.message
        : "Connect to the internet to share this note";
  } finally {
    isBusy.value = false;
  }
}

// The server has to know a note before others can join it.
void attempt(() => $sync.flush());

onBeforeUnmount(
  $live.listen((message) => {
    if (message.type === "access" && message.note === props.noteId) {
      void attempt(async () => {});
    }
  }),
);

const toggleLink = (role: InvitedRole, isOn: boolean) =>
  attempt(() =>
    isOn
      ? sharing.turnOnLink(props.noteId, role)
      : sharing.turnOffLink(props.noteId, role),
  );

async function copyLink(role: InvitedRole) {
  // After the #, browsers keep it to themselves, so it reaches no server log.
  const link = `${window.location.origin}/invite#${linkFor(role)!.token}`;
  try {
    await navigator.clipboard.writeText(link);
    copied.value = role;
    setTimeout(() => (copied.value = undefined), 2000);
  } catch {
    window.prompt("Copy this link", link);
  }
}

function changeRole({ user_id }: Member, event: Event) {
  const role = (event.target as HTMLSelectElement).value as InvitedRole;
  return attempt(() => sharing.setRole(props.noteId, user_id, role));
}

function remove({ user_id }: Member) {
  if (removing.value !== user_id) {
    removing.value = user_id;
    return;
  }
  removing.value = undefined;
  return attempt(() => sharing.removeMember(props.noteId, user_id));
}
</script>

<style scoped>
:deep(.v-switch__track:not(.bg-primary)) {
  background: #94a3b8;
}
</style>
