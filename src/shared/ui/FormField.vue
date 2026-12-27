<script setup lang="ts">
import { useId } from "vue";
defineProps<{ label: string; error?: string }>();
const id = useId();
</script>
<template>
  <label :for="id"
    >{{ $tr(label)
    }}<slot
      :control="{
        id,
        'aria-invalid': error ? ('true' as const) : undefined,
        'aria-describedby': error ? id + '-error' : undefined,
      }"
    /><span v-if="error" :id="id + '-error'" role="alert">{{
      $tr(error)
    }}</span></label
  >
</template>
