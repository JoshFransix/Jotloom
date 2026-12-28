import { useTheme } from "vuetify";

/** The page's head reads this too, so it starts in the right colours. */
const THEME_KEY = "jotloom-theme";

export const useAppearance = () => {
  const theme = useTheme();
  const isDark = computed(() => theme.global.current.value.dark);

  function toggle() {
    const name = isDark.value ? "light" : "dark";
    const apply = async () => {
      document.documentElement.dataset.theme = name;
      theme.change(name);
      await nextTick();
    };
    localStorage.setItem(THEME_KEY, name);

    const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isCalm || !("startViewTransition" in document)) void apply();
    else document.startViewTransition(apply);
  }

  return {
    isDark,
    toggle,
    icon: computed(() =>
      isDark.value ? "mdi-weather-sunny" : "mdi-weather-night",
    ),
    label: computed(() => (isDark.value ? "Light mode" : "Dark mode")),
  };
};
