export const useAuthApi = () => {
  const { $api, $sync } = useNuxtApp();
  const apiUrl = useRuntimeConfig().public.apiUrl as string;

  return {
    signUp: (full_name: string, email: string, password: string) =>
      $api.open("/auth/signup", { full_name, email, password }),
    login: (email: string, password: string) =>
      $api.open("/auth/login", { email, password }),
    logout: () => $sync.logOut(),
    getProviders: () => $api.lookup<{ google: boolean }>("/auth/providers"),
    loginWithGoogle: () => {
      window.location.href = `${apiUrl}/auth/google`;
    },
  };
};
