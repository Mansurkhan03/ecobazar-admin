<script setup>
import StoreIllustration from "./shared/components/StoreIllustration.vue";
import { Eye, EyeOff, ArrowRight, Mail, LockKeyhole } from "@lucide/vue";
const reveal = ref(false);
import AdminNav from "./shared/components/AdminNav.vue";
import { PanelLeft, Search, ChevronRight } from "@lucide/vue";
const collapsed = ref(false);

import AdminPreferences from "./shared/components/AdminPreferences.vue";
import UiButton from "./shared/ui/UiButton.vue";
import FormField from "./shared/ui/FormField.vue";
import UiInput from "./shared/ui/UiInput.vue";
import { store, loadSettings } from "./features/settings/useStoreSettings";
onMounted(loadSettings);

import {
  computed,
  nextTick,
  ref,
  onMounted,
  watch,
  provide,
  inject,
} from "vue";
import { useRouter, useRoute } from "vue-router";
import { visible, session, login, logout, identify, clear } from "./api";
import { titles } from "./resources";
const loadFailed = inject("loadFailed");
function reloadAdmin() {
  window.location.reload();
}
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
  reveal.value = false;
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
      if (!session.notice) error.value = e.message;
      if (session.token && !session.forbidden) clear();
    } finally {
      busy.value = false;
    }
  }
});
</script>
<template>
  <p v-if="loadFailed" role="alert" class="connection-alert">
    {{
      $tr("Admin connection interrupted. Reload once the server is available.")
    }}
    <button @click="reloadAdmin">{{ $tr("Reload") }}</button>
  </p>
  <p v-if="store.error">
    {{ $tr("Store settings unavailable.") }}
    <button @click="loadSettings">{{ $tr("Retry settings") }}</button>
  </p>
  <div v-if="!session.user" class="gate">
    <div class="welcome">
      <StoreIllustration />
      <div class="brand">{{ store.storeName }}</div>
      <p>{{ $tr("Store administration") }}</p>
    </div>
    <div class="login-panel">
      <AdminPreferences />
      <form @submit.prevent="signIn">
        <div class="brand">
          <img src="/leaf.svg" alt="" />{{ store.storeName }}
        </div>
        <h1>
          {{ $tr(session.forbidden ? "Access denied" : "Admin sign in") }}
        </h1>
        <p v-if="session.forbidden">
          {{ $tr("Use an account with store administrator access.") }}
        </p>
        <div class="login-field">
          <Mail /><FormField :label="$tr('Email address')" v-slot="{ control }"
            ><UiInput
              v-bind="control"
              type="email"
              required
              v-model="email"
              autocomplete="username"
          /></FormField>
        </div>
        <div class="login-field">
          <LockKeyhole /><FormField
            :label="$tr('Password')"
            v-slot="{ control }"
            ><UiInput
              v-bind="control"
              :type="reveal ? 'text' : 'password'"
              required
              autocomplete="current-password"
              v-model="password"
          /></FormField>
          <button
            type="button"
            class="reveal"
            :aria-label="$tr(reveal ? 'Hide characters' : 'Show characters')"
            @click="reveal = !reveal"
          >
            <EyeOff v-if="reveal" /><Eye v-else />
          </button>
        </div>
        <p role="status" v-if="session.notice">{{ $tr(session.notice) }}</p>
        <p role="alert" v-if="error">{{ $tr(error) }}</p>
        <UiButton type="submit" :loading="busy"
          >{{ $tr("Sign in") }}<ArrowRight
        /></UiButton>
      </form>
    </div>
  </div>
  <div
    v-else
    class="shell"
    :class="{ collapsed, open: menu }"
    @keydown.esc="menu = false"
  >
    <a class="skip" href="#workspace" @click.prevent="$refs.main.focus()">{{
      $tr("Skip to workspace")
    }}</a>
    <AdminNav
      ref="navigation"
      :sections="sections"
      :busy="busy"
      @navigate="menu = false"
      @logout="signOut"
    />
    <main id="workspace" tabindex="-1" ref="main">
      <header>
        <button
          class="desktop"
          aria-controls="navigation"
          :aria-label="$tr('Menu')"
          :aria-expanded="!collapsed"
          @click="collapsed = !collapsed"
        >
          <PanelLeft />
        </button>
        <button
          class="mobile"
          aria-controls="navigation"
          :aria-label="$tr('Menu')"
          :aria-expanded="menu"
          @click="menu = !menu"
        >
          <PanelLeft />
        </button>
        <span class="crumb"
          >{{ $tr("Store administration") }}<ChevronRight />
          <span>{{ $tr(titles[$route.meta.resource]) }}</span></span
        >
        <button
          class="find"
          :aria-label="$tr('Find a page')"
          @click="$refs.navigation.search()"
        >
          <Search />
        </button>
        <AdminPreferences />
        <span class="avatar" aria-hidden="true">{{
          (session.user.name || session.user.email || "?")
            .slice(0, 1)
            .toUpperCase()
        }}</span>
        <strong>{{ session.user.name || session.user.email }}</strong>
      </header>
      <div class="workspace">
        <h1>{{ $tr(titles[$route.meta.resource]) }}</h1>
        <p v-if="recordNotice" role="status">{{ $tr(recordNotice) }}</p>
        <RouterView v-if="sections[$route.meta.resource]" :key="$route.path" />
        <p v-else-if="$route.name !== 'dashboard'" role="alert">
          {{ $tr("Access denied. Choose a section available to your role.") }}
        </p>
      </div>
    </main>
  </div>
</template>

<style scoped>
.connection-alert {
  background: var(--surface);
  color: var(--text);
  padding: 12px 20px;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}
</style>
