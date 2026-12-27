<template>
    <div>

        <!-- Logout dialog -->
        <v-dialog persistent v-model="logoutDialog" max-width="500px" scrollable>
            <div class="tw-rounded-xl tw-text-white tw-w-full tw-bg-slate-700 tw-mx-auto tw-py-12 tw-px-6 sm:tw-text-sm">
                <h1 class="fira tw-font-semibold tw-text-center tw-text-xl sm:tw-text-sm">
                    Logout
                </h1>
                <div class="tw-text-center tw-mt-4">
                    <h3 class="tw-text-sm">Are you sure you want to logout?</h3>
                    <p v-if="unsent" role="alert" class="tw-text-sm tw-mt-3 tw-text-red-300">
                        {{ unsent === 1 ? '1 note has changes that have' : `${unsent} notes have changes that have` }}
                        not reached your account. Logging out now loses them for good.
                    </p>
                    <p v-else class="tw-text-xs tw-mt-3 tw-text-slate-300">
                        Your notes are removed from this device and come back when you log in.
                    </p>
                    <div class="tw-mt-8">
                        <v-btn rounded class="mr-3" color="primaryLight" @click="$emit('close-dialog')"
                            depressed>{{ unsent ? 'Go back' : 'Cancel' }}</v-btn>

                        <v-btn :loading="loadLogout" @click="logout" rounded color="primary" depressed>{{ unsent ? 'Log out anyway' : 'Continue' }}</v-btn>
                    </div>
                </div>
            </div>
        </v-dialog>

        <v-snackbar v-model="snackbar" :color="alertColor" location="top" position="fixed">
            {{ alertText }}

            <template v-slot:actions>
                <v-btn icon color="red" variant="text" @click="snackbar = false">
                    <v-icon>mdi-close</v-icon>
                </v-btn>
            </template>
        </v-snackbar>
    </div>
</template>
<script setup>
import { storeToRefs } from 'pinia'

const authStore = useAuth()
const { logoutDialog } = storeToRefs(authStore)
const { logout: logoutApi } = useAuthApi()

const emit = defineEmits(['close-dialog'])

const { $sync } = useNuxtApp()

const unsent = ref(0)
const loadLogout = ref(false)
const snackbar = ref(false)
const alertText = ref("");
const alertColor = ref("info");

watch(logoutDialog, () => {
    unsent.value = 0
})

async function logout() {
    try {
        loadLogout.value = true
        const hasBeenWarned = unsent.value > 0
        unsent.value = await $sync.flush()
        if ($sync.state.value === 'offline') throw new Error('Connect to the internet to log out')
        if (unsent.value && !hasBeenWarned) {
            loadLogout.value = false
            return
        }
        await logoutApi()
        window.location = '/'
    } catch (error) {
        loadLogout.value = false
        alertText.value = navigator.onLine
            ? error.message
            : "Connect to the internet to log out"
        alertColor.value = 'red'
        snackbar.value = true
    }
}
</script>