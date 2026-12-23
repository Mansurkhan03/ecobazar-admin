<script setup lang="ts">
import { store } from "../settings/useStoreSettings";
import { amount } from "../../api";
import UiTable from "../../shared/ui/UiTable.vue";
import type { Promo } from "./draft";
defineProps<{ busy: boolean; codes: Promo[] }>();
defineEmits<{ edit: [id: number]; toggle: [row: Promo] }>();
</script>
<template>
  <UiTable label="Promo codes" :loading="busy">
    <template #head>
      <tr>
        <th>Code</th>
        <th>Discount</th>
        <th>Used / limit</th>
        <th>Status</th>
        <th>Actions</th>
      </tr>
    </template>

    <tr v-for="row in codes" :key="row.id">
      <td>{{ row.code }}</td>
      <td>
        {{
          row.discountType === "percentage"
            ? row.discountValue + "%"
            : row.currency || store.currency
              ? amount(row.discountValue, row.currency || store.currency)
              : "—"
        }}
      </td>
      <td>{{ row.usedCount }} / {{ row.usageLimit ?? "∞" }}</td>
      <td>
        {{
          row.currency && store.currency && row.currency !== store.currency
            ? "Currency mismatch"
            : row.isActive
              ? "Active"
              : "Inactive"
        }}
      </td>
      <td>
        <div class="actions">
          <button :disabled="busy" @click="$emit('edit', row.id)">Edit</button>
          <button
            :disabled="busy"
            class="secondary"
            @click="$emit('toggle', row)"
          >
            {{ row.isActive ? "Deactivate" : "Activate" }}
          </button>
        </div>
      </td>
    </tr>
  </UiTable>
</template>
<style scoped>
td:first-child {
  min-width: 9rem;
  overflow-wrap: anywhere;
  word-break: break-word;
}
td .actions {
  margin: 0;
  min-width: 8rem;
}
td button {
  max-width: 100%;
  overflow-wrap: anywhere;
  word-break: break-word;
}
</style>
