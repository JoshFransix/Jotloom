import { defineStore } from "pinia";
import type { Profile } from "~/lib/api-client";

export const PROFILE_KEY = "jotloom_user";

const savedProfile = (): Profile | null =>
  JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null");

export const useAuth = defineStore("auth-store", {
  state: () => ({
    user: null as Profile | null,
    isLoading: false,
    logoutDialog: false,
  }),

  getters: {
    isAuthenticated: (state) => state.user !== null,
    getUser: (state) => state.user,
  },

  actions: {
    setUser(user: Profile | null) {
      this.user = user;
      if (user) localStorage.setItem(PROFILE_KEY, JSON.stringify(user));
      else localStorage.removeItem(PROFILE_KEY);
    },

    /** Only who the person is, so the app can open without a connection. */
    loadProfile() {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user");
      this.user = savedProfile();
    },

    /** Tabs share the saved profile, but each holds a user of its own. */
    hasChangedElsewhere() {
      return savedProfile()?.id !== this.user?.id;
    },

    SET_LOADER(payload: boolean) {
      this.isLoading = payload;
    },

    SET_LOGOUT(payload: boolean) {
      this.logoutDialog = payload;
    },
  },
});
