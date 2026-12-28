<template>
    <div>
        <div>
            <v-menu :close-on-content-click="false">
                <template v-slot:activator="{ props }">
                    <button type="button" v-bind="props" aria-label="Account" v-tooltip:bottom="'Account'" class="tw-cursor-pointer tw-rounded-full tw-p-1">
                        <v-avatar size="30" v-if="avatarUrl" :image="avatarUrl"
                            color="primary"></v-avatar>
                        <v-avatar size="35" v-else color="primary">{{ getFirstLetter() }}</v-avatar>
                        <v-icon size="20" color="var(--muted)">mdi-chevron-down</v-icon>
                    </button>
                </template>
                <v-card min-width="300px" ripple color="surface" border="primary" rounded>
                    <div class="tw-px-4 tw-py-3">
                        <h1>{{ fullName }}</h1>
                        <h3 class="tw-text-sm tw-mt-2">{{ email }}</h3>
                    </div>
                    <v-divider></v-divider>
                    <v-list bg-color="transparent">
                        <v-list-item @click="$router.push('/')" prepend-icon="mdi-home" title="Back to home"
                            value="backToHome"></v-list-item>
                        <v-list-item @click="toggle" :prepend-icon="icon" :title="label"
                            value="theme"></v-list-item>
                        <v-list-item @click="$emit('logout')" prepend-icon="mdi-logout" title="Logout"
                            value="logout"></v-list-item>
                    </v-list>
                </v-card>
            </v-menu>
        </div>
    </div>
</template>
<script setup>
const authStore = useAuth()
const { icon, label, toggle } = useAppearance()

const user = computed(() => authStore.getUser)
const fullName = computed(() => user.value?.full_name || 'User')
const email = computed(() => user.value?.email || '')
const avatarUrl = computed(() => user.value?.avatar_url || '')

const getFirstLetter = () => {
    return fullName.value[0]?.toUpperCase() || 'U';
};

const emit = defineEmits(['logout'])


</script>