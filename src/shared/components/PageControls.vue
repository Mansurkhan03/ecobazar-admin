<script setup>
defineProps({ result: { type: Object, required: true } });
defineEmits(["change"]);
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
      <select
        :value="result.limit"
        @change="$emit('change', 1, Number($event.target.value))"
      >
        <option v-for="size in [20, 25, 50, 100]" :key="size" :value="size">
          {{ size }}
        </option>
      </select>
    </label>
  </div>
</template>
