<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from "vue";
const open = defineModel<boolean>({ required: true });
const props = defineProps<{ label: string; loading?: boolean }>();
const dialog = ref<HTMLDialogElement>();
let trigger: HTMLElement | null = null;
function close() {
  dialog.value?.close();
  trigger?.focus();
  trigger = null;
}
watch(
  [open, dialog],
  ([show, element]) => {
    if (!element) return;
    if (show && !element.open) {
      trigger =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      element.showModal();
    } else if (!show && element.open) close();
  },
  { flush: "post" },
);
function cancel() {
  if (!props.loading) open.value = false;
}
onBeforeUnmount(close);
</script>
<template>
  <Teleport to="body"
    ><dialog
      ref="dialog"
      :aria-label="label"
      :aria-busy="loading || undefined"
      @cancel.prevent="cancel"
    >
      <slot :close="cancel" /></dialog
  ></Teleport>
</template>
<style scoped>
dialog {
  border: none;
  border-radius: var(--radius-lg, 16px);
  width: min(90vw, 430px);
  padding: 1.6rem;
}
dialog::backdrop {
  background: #0e302b80;
}
</style>
