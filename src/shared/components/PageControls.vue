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
    {{ $tr("No records found") }}
  </p>
  <div v-else class="pager">
    <button
      type="button"
      :disabled="result.page <= 1"
      @click="$emit('change', result.page - 1)"
    >
      {{ $tr("Previous") }}
    </button>
    <span
      >{{ $tr("Page") }} {{ $num(result.page) }} {{ $tr("of") }}
      {{ $num(result.totalPages) }} · {{ $num(result.total) }}
      {{ $tr("records") }}</span
    >
    <button
      type="button"
      :disabled="result.page >= result.totalPages"
      @click="$emit('change', result.page + 1)"
    >
      {{ $tr("Next") }}
    </button>
    <label
      >{{ $tr("Rows per page") }}
      <select :value="result.limit" @change="resize">
        <option v-for="size in [20, 25, 50, 100]" :key="size" :value="size">
          {{ size }}
        </option>
      </select>
    </label>
  </div>
</template>
