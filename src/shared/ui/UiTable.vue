<script setup lang="ts">
defineProps<{ label: string; loading?: boolean }>();
</script>
<template>
  <div
    class="tablewrap"
    role="region"
    tabindex="0"
    :aria-label="label"
    :aria-busy="loading || undefined"
  >
    <table>
      <thead>
        <slot name="head" />
      </thead>
      <tbody>
        <slot />
      </tbody>
    </table>
  </div>
</template>
<style scoped>
.tablewrap {
  min-width: 0;
  max-width: 100%;
  overflow-x: auto;
}
table {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
}
</style>
