// https://nuxt.com/docs/api/configuration/nuxt-config

// import vuetify from "vite-plugin-vuetify";

export default defineNuxtConfig({
  ssr: false,

  nitro: {
    preset: "static",
  },

  runtimeConfig: {
    public: {
      apiUrl: process.env.NUXT_PUBLIC_API_URL || "http://localhost:3000",
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: "en" },
      title: "JotLoom - Your Creative Hub",
      viewport: "width=device-width, initial-scale=1, interactive-widget=resizes-content",
      meta: [
        { charset: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1, interactive-widget=resizes-content" },
        { hid: "description", name: "description", content: "" },
        { name: "format-detection", content: "telephone=no" },
        {
          hid: "description",
          name: "description",
          content: "Your Creative Hub",
        },
      ],
      script: [
        {
          // Before anything is drawn, so light mode does not start dark.
          innerHTML:
            'try{if(localStorage.getItem("jotloom-theme")==="light")document.documentElement.dataset.theme="light"}catch{}',
        },
      ],
      link: [
        { rel: "icon", type: "image/png", href: "/favicon.ico" },
        { rel: "manifest", href: "/manifest.webmanifest" },
        { rel: "apple-touch-icon", href: "/icon-192.png" },
      ],
    },
    pageTransition: {
      name: "page",
      mode: "out-in", // default
    },
    layoutTransition: {
      name: "page",
      mode: "out-in", // default
    },
  },
  devtools: { enabled: true },
  devServer: {
    port: 9000,
  },
  css: [
    "vuetify/lib/styles/main.sass",
    "@mdi/font/css/materialdesignicons.min.css",
    "~/assets/scss/main.scss",
    "~/assets/css/main.css",
  ],
  postcss: {
    plugins: {
      tailwindcss: {},
      autoprefixer: {},
    },
  },
  modules: [
    // async (options, nuxt) => {
    //   nuxt.hooks.hook("vite:extendConfig", (config) =>
    //     // @ts-ignore
    //     config.plugins.push(vuetify())
    //   );
    // },

    "@nuxtjs/google-fonts",
    "@pinia/nuxt",
    "@vite-pwa/nuxt",
  ],

  pwa: {
    registerType: "prompt",
    manifest: {
      name: "JotLoom",
      short_name: "JotLoom",
      description: "Write and organize your thoughts",
      start_url: "/dashboard",
      display: "standalone",
      background_color: "#0F172A",
      theme_color: "#0F172A",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        {
          src: "/icon-maskable.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    },
    workbox: {
      globPatterns: [
        "index.html",
        "favicon.ico",
        "_nuxt/**/*.{js,css,webp}",
        "_nuxt/**/*{latin*,materialdesignicons*}.woff2",
      ],
      navigateFallback: "/",
      // The icon font is requested with ?v=, which would miss the stored copy.
      ignoreURLParametersMatching: [/^v$/, /^utm_/, /^fbclid$/],
    },
  },

  plugins: [{ src: "@/plugins/aos", ssr: false, mode: "client" }],

  pinia: {
    autoImports: [
      // automatically imports `defineStore`
      "defineStore", // import { defineStore } from 'pinia'
      ["definePiniaStore", "acceptHMRUpdate"], // import { defineStore as definePiniaStore } from 'pinia'
    ],
  },

  imports: {
    dirs: ["stores"],
  },

  // Google fonts
  googleFonts: {
    families: {
      Poppins: [400, 600],
      Lato: true,
      "Fira+Sans": true,
    },
  },

  build: {
    transpile: ["vuetify"],
  },
  vite: {
    define: {
      "process.env.DEBUG": false,
    },
    css: {
      preprocessorOptions: {
        scss: {
          silenceDeprecations: ["import"],
        },
      },
    },
    ssr: {
      noExternal: ["vuetify"],
    },
  },
});
