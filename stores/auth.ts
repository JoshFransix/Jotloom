import { defineStore } from "pinia";
import type { Profile } from "~/lib/api-client";

const PROFILE = "jotloom_user";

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
      if (user) localStorage.setItem(PROFILE, JSON.stringify(user));
      else localStorage.removeItem(PROFILE);
    },

    /** Only who the person is, so the app can open without a connection. */
    loadProfile() {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("user");
      const saved = localStorage.getItem(PROFILE);
      if (saved) this.user = JSON.parse(saved);
    },

    SET_LOADER(payload: boolean) {
      this.isLoading = payload;
    },

    SET_LOGOUT(payload: boolean) {
      this.logoutDialog = payload;
    },
  },
});
