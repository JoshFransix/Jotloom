<template>
  <section aria-label="People" class="tw-flex tw-flex-col tw-text-white">
    <header
      class="tw-flex tw-min-h-[64px] tw-items-center tw-justify-between tw-border-b tw-border-white/10 tw-pl-4 tw-pr-2"
    >
      <h2 class="tw-text-brand-primary">People</h2>
      <v-btn
        icon="mdi-close"
        size="small"
        variant="text"
        aria-label="Close"
        @click="$emit('close')"
      />
    </header>

    <div class="tw-flex-1 tw-overflow-y-auto tw-px-4 tw-py-4">
      <p v-if="problem" role="alert" class="tw-mb-4 tw-text-sm tw-text-red-300">
        {{ problem }}
      </p>
      <p v-if="!isOnServer" class="tw-text-sm tw-text-slate-300">
        You can invite people as soon as this note is saved to your account.
      </p>
      <v-skeleton-loader
        v-else-if="!overview && !problem"
        color="transparent"
        type="list-item-avatar@3"
      />

      <Transition name="rise">
        <div v-if="overview">
          <h3 class="tw-text-xs tw-text-slate-300">In this note</h3>
          <TransitionGroup tag="ul" name="items" class="tw-relative tw-mt-1">
            <li
              v-for="member in overview.members"
              :key="member.user_id"
              class="tw-flex tw-w-full tw-items-center tw-gap-3 tw-py-2"
            >
              <v-badge
                :model-value="isHere(member)"
                dot
                bordered
                color="#4ade80"
                location="bottom right"
                offset-x="3"
                offset-y="3"
              >
                <v-avatar
                  size="34"
                  color="primary"
                  :image="member.avatar_url ?? undefined"
                >
                  <span v-if="!member.avatar_url">{{
                    member.name[0]?.toUpperCase()
                  }}</span>
                </v-avatar>
              </v-badge>
              <div class="tw-min-w-0 tw-flex-1">
                <p class="tw-truncate tw-text-sm">
                  {{ member.name }}{{ member.user_id === myId ? " (you)" : "" }}
                </p>
                <p class="tw-text-xs tw-text-slate-300">
                  {{ isHere(member) ? "Here now" : roleNames[member.role] }}
                </p>
              </div>
              <template v-if="isOwner && member.role !== 'owner'">
                <select
                  :value="member.role"
                  :disabled="isBusy"
                  :aria-label="`What ${member.name} can do`"
                  class="tw-rounded tw-bg-brand-raised tw-px-1.5 tw-py-1 tw-text-xs"
                  @change="changeRole(member, $event)"
                >
                  <option value="editor">Can edit</option>
                  <option value="viewer">Can view</option>
                </select>
                <v-btn
                  class="tw--ml-2 tw--mr-2"
                  :icon="
                    removing === member.user_id
                      ? 'mdi-account-remove'
                      : 'mdi-close'
                  "
                  size="x-small"
                  variant="text"
                  :color="removing === member.user_id ? '#fca5a5' : undefined"
                  :disabled="isBusy"
                  :aria-label="
                    removing === member.user_id
                      ? `Yes, remove ${member.name}`
                      : `Remove ${member.name}`
                  "
                  @click="remove(member)"
                />
              </template>
            </li>
          </TransitionGroup>
          <Transition name="fade">
            <p v-if="removing" role="status" class="tw-text-xs tw-text-red-300">
              Press again to remove them from this note.
            </p>
          </Transition>

          <template v-if="isOwner">
            <h3 class="tw-mt-6 tw-text-xs tw-text-slate-300">
              Invite with a link
            </h3>
            <div
              v-for="{ role, label } in linkKinds"
              :key="role"
              class="tw-mt-1 tw-flex tw-min-h-[48px] tw-items-center tw-justify-between"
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
              <Transition name="fade">
                <v-btn
                  v-if="linkFor(role)"
                  rounded
                  size="small"
                  color="primary"
                  @click="copyLink(role)"
                >
                  {{ copied === role ? "Copied" : "Copy link" }}
                </v-btn>
              </Transition>
            </div>
            <p class="tw-mt-2 tw-text-xs tw-text-slate-300">
              For anyone with a JotLoom account. Turning a link off does not
              remove people who already joined.
            </p>
          </template>
        </div>
      </Transition>
    </div>
  </section>
</template>

<script setup lang="ts">
import type {
  InvitedRole,
  Member,
  SharingOverview,
} from "~/composables/useSharing";
import { ApiError } from "~/lib/api-client";
import type { Role } from "~/lib/notes/database";
import type { Peer } from "~/lib/notes/live";

const props = defineProps<{
  noteId: string;
  /** Others can only join a note that the server knows. */
  isOnServer: boolean;
  peers: Peer[];
}>();
defineEmits<{ close: [] }>();

const linkKinds: { role: InvitedRole; label: string }[] = [
  { role: "editor", label: "Can edit" },
  { role: "viewer", label: "Can view" },
];
const roleNames: Record<Role, string> = {
  owner: "Owner",
  editor: "Can edit",
  viewer: "Can view",
};

const { $live } = useNuxtApp();
const sharing = useSharing();
const myId = useAuth().user?.id;

const overview = ref<SharingOverview>();
const problem = ref("");
const isBusy = ref(false);
const copied = ref<InvitedRole>();
const removing = ref<string>();

const isOwner = computed(() => overview.value?.role === "owner");
const isHere = ({ user_id }: Member) =>
  user_id === myId || props.peers.some((peer) => peer.user_id === user_id);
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
        : "Connect to the internet to see and invite people";
  } finally {
    isBusy.value = false;
  }
}

const load = () => attempt(async () => {});
watch(
  () => props.isOnServer,
  (isKnown) => {
    if (isKnown) void load();
  },
  { immediate: true },
);

const isOnline = useOnline();
watch(isOnline, (isNow) => {
  if (isNow && props.isOnServer) void load();
});

onBeforeUnmount(
  $live.listen((message) => {
    if (message.type === "access" && message.note === props.noteId) {
      void load();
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
.v-switch {
  margin-left: 4px;
}

:deep(.v-switch__track:not(.bg-primary)) {
  background: #94a3b8;
}
</style>
