<script setup lang="ts">
defineProps<{ busy: boolean; single?: boolean; error: string }>();
const emit = defineEmits<{ close: [] }>();
</script>
<template>
  <p v-if="error" role="alert">{{ $tr(error) }}</p>
  <div class="actions">
    <button :disabled="busy">
      {{ $tr(busy ? "Working…" : "Save changes") }}</button><button
      v-if="!single"
      type="button"
      class="secondary"
      :disabled="busy"
      @click="emit('close')"
    >
      {{ $tr("Cancel") }}
    </button>
  </div>
</template>
