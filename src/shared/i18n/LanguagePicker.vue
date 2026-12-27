<script setup lang="ts">
import { locale, selectLanguage } from "./index";
async function change(event: Event) {
  const select = event.target as HTMLSelectElement;
  await selectLanguage(select.value);
  select.value = locale.value;
}
</script>
<template>
  <select
    class="language"
    :aria-label="$tr('Language')"
    :value="locale"
    @change="change"
  >
    <option value="en" lang="en">English</option>
    <option value="uz" lang="uz">O‘zbekcha</option>
    <option value="ru" lang="ru">Русский</option>
  </select>
</template>
<style scoped>
select.language {
  width: auto;
  max-width: 8rem;
  min-height: 2rem;
  padding: 0.2rem 0.35rem;
  border: 1px solid currentColor;
  border-radius: 0.4rem;
  font: inherit;
  color: inherit;
  background: transparent;
  cursor: pointer;
}
option {
  color: #18221b;
  background: white;
}
</style>
