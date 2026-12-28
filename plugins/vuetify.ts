import { createVuetify, type ThemeDefinition } from "vuetify";
import * as components from "vuetify/components";
import * as directives from "vuetify/directives";

const dark: ThemeDefinition = {
  dark: true,
  colors: {
    background: "#0f172a",
    surface: "#14203b",
    "surface-variant": "#e2e8f0",
    "on-surface-variant": "#0f172a",
    primary: "#2fc7de",
    primaryLight: "#14203b",
    secondary: "#0f172a",
    menu: "#1c2b4d",
  },
};

const light: ThemeDefinition = {
  dark: false,
  colors: {
    background: "#f5f8fc",
    surface: "#ffffff",
    "surface-variant": "#1e293b",
    "on-surface-variant": "#ffffff",
    primary: "#0c7487",
    primaryLight: "#e1ecf3",
    secondary: "#ffffff",
    menu: "#ffffff",
  },
};

export default defineNuxtPlugin((nuxtApp) => {
  const vuetify = createVuetify({
    ssr: true,
    components,
    directives,
    theme: {
      defaultTheme:
        document.documentElement.dataset.theme === "light" ? "light" : "dark",
      themes: { dark, light },
    },
  });

  nuxtApp.vueApp.use(vuetify);
});
