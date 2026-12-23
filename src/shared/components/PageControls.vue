<script setup lang="ts">
import type { Page } from "../composables/usePagination";
defineProps<{
  result: Pick<Page<unknown>, "page" | "limit" | "totalPages" | "total">;
}>();
const emit = defineEmits<{ change: [page: number, limit?: number] }>();
function resize(event: Event) {
  if (event.target instanceof HTMLSelectElement)
    emit("change", 1, Number(event.target.value));
}
</script>
<template>
  <p v-if="result.total === 0" role="status">
    No records found (Ma’lumot topilmadi)
  </p>
  <div v-else class="pager">
    <button
      type="button"
      :disabled="result.page <= 1"
      @click="$emit('change', result.page - 1)"
    >
      Previous
    </button>
    <span
      >Page {{ result.page }} of {{ result.totalPages }} ·
      {{ result.total }} records</span
    >
    <button
      type="button"
      :disabled="result.page >= result.totalPages"
      @click="$emit('change', result.page + 1)"
    >
      Next
    </button>
    <label
      >Rows per page
      <select :value="result.limit" @change="resize">
        <option v-for="size in [20, 25, 50, 100]" :key="size" :value="size">
          {{ size }}
        </option>
      </select>
    </label>
  </div>
</template>
