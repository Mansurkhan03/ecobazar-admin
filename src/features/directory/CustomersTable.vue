<script setup lang="ts">
import type { Customer } from "./directory.types";
import UiTable from "../../shared/ui/UiTable.vue";
defineProps<{ rows: Customer[] }>();
</script>
<template>
  <UiTable label="Customers"
    ><template #head
      ><tr>
        <th>Account</th>
        <th>Email</th>
      </tr></template
    >
    <tr v-for="row in rows" :key="row.id">
      <td data-label="Account">#{{ row.id }} {{ row.name }}</td>
      <td data-label="Email">{{ row.email }}</td>
    </tr></UiTable
  >
</template>
