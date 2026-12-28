import { createApiClient } from "~/lib/api-client";

export default defineNuxtPlugin(() => {
  const auth = useAuth();
  auth.loadProfile();
  return {
    provide: {
      api: createApiClient(
        useRuntimeConfig().public.apiUrl as string,
        (session) => auth.setUser(session?.user ?? null),
      ),
    },
  };
});
