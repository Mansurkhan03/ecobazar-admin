<script setup lang="ts">
import { ref, computed } from "vue";
import { Search, Mail } from "@lucide/vue";
import type { Customer } from "./directory.types";
import UiTable from "../../shared/ui/UiTable.vue";
const props = defineProps<{ rows: Customer[] }>();
const query = ref("");
const matches = computed(() => {
  const term = query.value.trim().toLowerCase();
  return props.rows.filter((row) =>
    [row.name, row.email, "#" + row.id].some((value) =>
      value?.toLowerCase().includes(term),
    ),
  );
});
</script>
<template>
  <div class="customer-filter">
    <Search /><input
      type="search"
      v-model="query"
      :aria-label="$tr('Search this page')"
      :placeholder="$tr('Search this page')"
    />
  </div>
  <UiTable v-if="matches.length" :label="$tr('Customers')">
    <template #head
      ><tr>
        <th>{{ $tr("Account") }}</th>
        <th>{{ $tr("Email") }}</th>
      </tr></template
    >
    <tr v-for="row in matches" :key="row.id">
      <td>
        <div class="identity">
          <span class="avatar" aria-hidden="true">{{
            (row.name || row.email || "?").slice(0, 1).toUpperCase()
          }}</span>
          <div>
            <strong>{{ row.name || "—" }}</strong><small>#{{ row.id }}</small>
          </div>
        </div>
      </td>
      <td>
        <span class="email-value"><Mail />{{ row.email || "—" }}</span>
      </td>
    </tr>
  </UiTable>
  <p v-else role="status">{{ $tr("No results") }}</p>
</template>
