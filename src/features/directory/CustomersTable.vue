<script setup lang="ts">
import type { Customer } from "./directory.types";
import UiTable from "../../shared/ui/UiTable.vue";
defineProps<{ rows: Customer[] }>();
</script>
<template>
  <UiTable :label="$tr('Customers')"
    ><template #head
      ><tr>
        <th>{{ $tr("Account") }}</th>
        <th>{{ $tr("Email") }}</th>
      </tr></template
    >
    <tr v-for="row in rows" :key="row.id">
      <td :data-label="$tr('Account')">#{{ row.id }} {{ row.name }}</td>
      <td :data-label="$tr('Email')">{{ row.email }}</td>
    </tr></UiTable
  >
</template>
