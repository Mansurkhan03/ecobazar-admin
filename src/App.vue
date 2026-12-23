<script setup>
import UiButton from "./shared/ui/UiButton.vue";
import FormField from "./shared/ui/FormField.vue";
import UiInput from "./shared/ui/UiInput.vue";
import { store, loadSettings } from "./features/settings/useStoreSettings";
onMounted(loadSettings);

import { computed, nextTick, ref, onMounted, watch, provide } from "vue";
import { useRouter, useRoute } from "vue-router";
import { visible, session, login, logout, identify, clear } from "./api";
import { titles } from "./resources";
const router = useRouter(),
  route = useRoute();
const sections = computed(() =>
  Object.fromEntries(Object.entries(titles).filter(([key]) => visible(key))),
);
watch([() => session.user, () => route.name], () => {
  if (session.user && route.name === "dashboard" && !visible("dashboard")) {
    const first = Object.keys(sections.value)[0];
    if (first) router.replace({ name: first });
  }
});
const recordNotice = ref("");
provide("announceRecordChange", (message) => {
  const stop = router.afterEach((to, from, failure) => {
    stop();
    if (session.user && !failure) recordNotice.value = message;
  });
});
watch(
  () => route.path,
  () => {
    recordNotice.value = "";
  },
  { flush: "sync" },
);
const email = ref(""),
  password = ref(""),
  error = ref(""),
  busy = ref(false),
  menu = ref(false);
async function signIn() {
  busy.value = true;
  error.value = "";
  try {
    await login(email.value, password.value);
    password.value = "";
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
async function signOut() {
  recordNotice.value = "";
  logout();
  email.value = password.value = error.value = "";
  menu.value = false;
  await nextTick();
  router.replace({ name: "dashboard" });
}
onMounted(async () => {
  if (session.token) {
    busy.value = true;
    try {
      await identify();
    } catch (e) {
      error.value = e.message;
      if (!session.forbidden) clear();
    } finally {
      busy.value = false;
    }
  }
});
</script>
<template>
  <p v-if="store.error">
    Store settings unavailable.
    <button @click="loadSettings">Retry settings</button>
  </p>
  <div v-if="!session.user" class="gate">
    <form @submit.prevent="signIn">
      <div class="brand">
        <img src="/leaf.svg" alt="" />{{ store.storeName }}
      </div>
      <h1>{{ session.forbidden ? "Access denied" : "Admin sign in" }}</h1>
      <p v-if="session.forbidden">
        Use an account with store administrator access.
      </p>
      <FormField label="Email address" v-slot="{ control }"
        ><UiInput
          v-bind="control"
          type="email"
          required
          v-model="email"
          autocomplete="username"
      /></FormField>
      <FormField label="Password" v-slot="{ control }"
        ><UiInput
          v-bind="control"
          type="password"
          required
          autocomplete="current-password"
          v-model="password"
      /></FormField>
      <p role="status" v-if="session.notice">{{ session.notice }}</p>
      <p role="alert" v-if="error">{{ error }}</p>
      <UiButton type="submit" :loading="busy">Sign in</UiButton>
    </form>
  </div>
  <div v-else class="shell">
    <a class="skip" href="#workspace" @click.prevent="$refs.main.focus()"
      >Skip to workspace</a
    >
    <aside :class="{ open: menu }">
      <RouterLink class="brand" to="/"
        ><img src="/leaf.svg" alt="" />{{ store.storeName }}</RouterLink
      >
      <nav>
        <RouterLink
          v-for="(label, key) in sections"
          :key="key"
          :to="{ name: key }"
          :class="{ 'router-link-active': key === $route.meta.resource }"
          @click="menu = false"
          >{{ label }}</RouterLink
        >
      </nav>
      <button class="secondary" @click="signOut" :disabled="busy">
        Sign out
      </button>
    </aside>
    <main id="workspace" tabindex="-1" ref="main">
      <header>
        <button class="mobile" @click="menu = !menu" :aria-expanded="menu">
          Menu</button
        ><span>Store administration</span
        ><strong>{{ session.user.name || session.user.email }}</strong>
      </header>
      <div class="workspace">
        <h1>{{ titles[$route.meta.resource] }}</h1>
        <p v-if="recordNotice" role="status">{{ recordNotice }}</p>
        <RouterView v-if="sections[$route.meta.resource]" :key="$route.path" />
        <p v-else-if="$route.name !== 'dashboard'" role="alert">
          Access denied. Choose a section available to your role.
        </p>
      </div>
    </main>
  </div>
</template>
