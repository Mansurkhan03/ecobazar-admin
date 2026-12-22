<script setup>
defineProps({ busy: Boolean, single: Boolean, error: String });
const emit = defineEmits(["close"]);
</script>
<template>
  <p v-if="error" role="alert">{{ error }}</p>
  <div class="actions">
    <button :disabled="busy">
      {{ busy ? "Working…" : "Save changes" }}</button><button
      v-if="!single"
      type="button"
      class="secondary"
      :disabled="busy"
      @click="emit('close')"
    >
      Cancel
    </button>
  </div>
</template>
