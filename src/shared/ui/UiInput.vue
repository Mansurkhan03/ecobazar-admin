<script setup lang="ts">
const [value, modifiers] = defineModel<string, "trim">({
  set(text) {
    return modifiers.trim ? text.trim() : text;
  },
});
defineProps<{ disabled?: boolean; loading?: boolean }>();
</script>
<template>
  <input
    v-model="value"
    :disabled="disabled || loading"
    :aria-busy="loading || undefined"
  />
</template>
