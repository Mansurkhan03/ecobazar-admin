<script setup lang="ts">
import { ref, onMounted, onUnmounted, useId } from "vue";
import { Globe, Sun, Moon } from "@lucide/vue";
import { locale, selectLanguage } from "../i18n";
import { dark, toggleTheme } from "../theme";
const languages = [
  { code: "en", name: "English" },
  { code: "uz", name: "O‘zbekcha" },
  { code: "ru", name: "Русский" },
];
const open = ref(false);
const picker = ref<HTMLElement>();
const trigger = ref<HTMLButtonElement>();
const menuId = useId();
function dismiss(event: Event) {
  if (!picker.value?.contains(event.target as Node)) open.value = false;
}
function close() {
  open.value = false;
  trigger.value?.focus();
}
function choose(code: string) {
  close();
  void selectLanguage(code);
}
onMounted(() => {
  document.addEventListener("pointerdown", dismiss);
  document.addEventListener("focusin", dismiss);
});
onUnmounted(() => {
  document.removeEventListener("pointerdown", dismiss);
  document.removeEventListener("focusin", dismiss);
});
</script>
<template>
  <div class="preferences">
    <button
      type="button"
      :aria-label="$tr(dark ? 'Light mode' : 'Dark mode')"
      :title="$tr(dark ? 'Light mode' : 'Dark mode')"
      @click="toggleTheme"
    >
      <Sun v-if="dark" /><Moon v-else />
    </button>
    <div ref="picker" class="picker" @keydown.esc.stop="close">
      <button
        ref="trigger"
        type="button"
        :aria-expanded="open"
        :aria-controls="menuId"
        :aria-label="$tr('Language') + ' · ' + locale.toUpperCase()"
        @click="open = !open"
      >
        <Globe />{{ locale.toUpperCase() }}
      </button>
      <div
        v-show="open"
        :id="menuId"
        class="choices-panel"
        role="group"
        :aria-label="$tr('Language')"
      >
        <button
          v-for="{ code, name } in languages"
          :key="code"
          type="button"
          :aria-pressed="code === locale"
          @click="choose(code)"
        >
          <span :lang="code">{{ name }}</span><small>{{
            code.toUpperCase()
          }}</small>
        </button>
      </div>
    </div>
  </div>
</template>
<style scoped>
.preferences,
.preferences button {
  display: flex;
  align-items: center;
  gap: 6px;
}
.preferences button {
  background: transparent;
  color: inherit;
  font-size: 14px;
  padding: 9px;
  line-height: 1.3;
  min-height: 36px;
  justify-content: center;
}
.preferences button:hover,
.preferences button[aria-expanded="true"] {
  background: var(--hover);
}
.picker {
  position: relative;
}
.choices-panel {
  position: absolute;
  z-index: 5;
  top: calc(100% + 9px);
  right: 0;
  width: min(226px, 75vw);
  padding: 6px;
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--border-soft);
  border-radius: 14px;
  box-shadow: 0 12px 32px #09182724;
}
.choices-panel button {
  width: 100%;
  justify-content: space-between;
  min-height: 51px;
  padding: 10px 14px;
  font-size: 16px;
  font-weight: 400;
}
.choices-panel button[aria-pressed="true"] {
  color: var(--accent);
  font-weight: 600;
}
.choices-panel small {
  font-weight: 400;
  font-size: 14px;
}
</style>
