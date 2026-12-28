import { vGlide } from "~/lib/glide";

export default defineNuxtPlugin(({ vueApp }) => {
  vueApp.directive("glide", vGlide);
});
