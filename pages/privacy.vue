<template>
  <div>
    <nav-bar />
    <v-main>
      <article
        class="tw-mx-auto tw-w-11/12 tw-max-w-2xl tw-py-16 tw-text-ink sm:tw-py-10"
      >
        <h1 class="tw-text-3xl tw-font-bold md:tw-text-xl">Privacy policy</h1>
        <p class="tw-mt-3 tw-text-sm tw-text-muted">
          Last updated 28 December 2026
        </p>
        <p class="tw-mt-8 tw-leading-7">
          JotLoom is a notes app built and run by Joshua Fransix. This page says
          what it stores about you, why, and who can see it.
        </p>

        <section v-for="{ title, points } in sections" :key="title">
          <h2 class="tw-mt-10 tw-text-lg tw-font-bold">{{ title }}</h2>
          <ul class="tw-mt-3 tw-list-disc tw-space-y-2 tw-pl-5">
            <li v-for="point in points" :key="point" class="tw-leading-7">
              {{ point }}
            </li>
          </ul>
        </section>

        <h2 class="tw-mt-10 tw-text-lg tw-font-bold">
          Questions and deleting your account
        </h2>
        <p class="tw-mt-3 tw-leading-7">
          To ask a question, get a copy of your data or have your account and
          everything in it deleted, write through the
          <nuxt-link class="tw-text-brand-primary tw-underline" to="/#contact"
            >contact form</nuxt-link
          >
          with the email address of your account.
        </p>
      </article>
    </v-main>
  </div>
</template>

<script setup lang="ts">
import NavBar from "~/components/Nav/NavBar.vue";

definePageMeta({ layout: "landing" });
useHead({ title: "Privacy policy - JotLoom" });

const sections = [
  {
    title: "What is stored",
    points: [
      "Your name, your email address and, if you use a password, a hash of it. The password itself is never stored.",
      "Your notes, folders and tags, and the earlier versions of your notes with who changed them and when.",
      "Who you share notes with, and what they are allowed to do.",
      "A copy of your notes on each device where you are logged in, so that they open offline. Logging out removes it from that device.",
    ],
  },
  {
    title: "Signing in with Google",
    points: [
      "Google sends JotLoom your name, email address, profile picture and Google account ID. JotLoom does not ask for anything else in your Google account.",
      "They are only used to create your account, log you in and show your name and picture in the app.",
      "They are not sold, used for advertising or passed on to other companies.",
    ],
  },
  {
    title: "Who can see your notes",
    points: [
      "Notes are private until you share them. Anyone who is logged in and has a sharing link can open that note. Turning the link off stops new people, and you can remove anyone who already joined.",
      "People in a shared note can see your name, and your picture if you have one.",
      "Notes are encrypted on the way to the server, but not end to end, so whoever runs the server could technically read them.",
    ],
  },
  {
    title: "Cookies",
    points: [
      "One cookie keeps you logged in for up to 30 days, and another lasts a few minutes while you sign in with Google. There are no advertising or tracking cookies.",
      "Your browser also remembers whether you chose light or dark mode.",
    ],
  },
  {
    title: "Other services",
    points: [
      "Netlify serves the website and a rented server stores the data. Both see the IP address you connect from.",
      "Voice typing uses the speech recognition of your browser, which may send the sound to the company that makes it. JotLoom never receives the sound.",
      "Messages from the contact form are delivered by EmailJS.",
    ],
  },
  {
    title: "How long it is kept",
    points: [
      "Your data is kept for as long as you have an account.",
      "When you delete a note, its text and history are erased from the server for you and everyone it was shared with.",
    ],
  },
];
</script>
