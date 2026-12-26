export default defineNuxtRouteMiddleware(() => {
  if (!useAuth().isAuthenticated) return navigateTo("/auth?login");
});
