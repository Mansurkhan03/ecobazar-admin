<script setup lang="ts">
import type { AuditEntry } from "./directory.types";
import UiTable from "../../shared/ui/UiTable.vue";
import { visible } from "../../api";
import { roles } from "./roles";
import { computed } from "vue";
const props = defineProps<{ rows: AuditEntry[] }>();
const entries = computed(() =>
  props.rows.map((row) => ({ row, target: auditTarget(row) })),
);
const destinations: Record<string, string> = {
  product: "products",
  category: "categories",
  order: "orders",
  delivery: "delivery",
  page: "content",
  review: "reviews",
  promo_code: "promo-codes",
};
function auditTarget(row: AuditEntry) {
  if (row.entityType === "store_settings" && visible("settings"))
    return { name: "settings" };
  let target = destinations[row.entityType];
  let id = String(row.entityId);
  if (row.entityType === "refund" || row.entityType === "variant") {
    const variant = row.entityType === "variant";
    target = variant ? "products" : "orders";
    const key = variant ? "productId" : "purchase";
    id = String(row.changes.after[key] ?? row.changes.before[key]);
  }
  if (target && visible(target) && /^\d+$/.test(id))
    return { name: target + "-detail", params: { id } };
}
</script>
<template>
  <UiTable :label="$tr('Audit')" class="audit"
    ><template #head
      ><tr>
        <th>{{ $tr("Time (UTC)") }}</th>
        <th>{{ $tr("Actor") }}</th>
        <th>{{ $tr("Action") }}</th>
        <th>{{ $tr("Entity") }}</th>
        <th>{{ $tr("Changes") }}</th>
      </tr></template
    >
    <tr v-for="{ row, target } in entries" :key="row.id">
      <td :data-label="$tr('Time (UTC)')">
        {{
          new Date(row.createdAt * 1000)
            .toISOString()
            .replace("T", " ")
            .slice(0, 19)
        }}
      </td>
      <td :data-label="$tr('Actor')">
        {{ row.actor.email
        }}<small>{{
          row.actor.roles
            .map((r) => $tr(roles[r]))
            .filter(Boolean)
            .join(", ")
        }}</small>
      </td>
      <td :data-label="$tr('Action')">
        <span class="pill">{{ row.action }}</span>
      </td>
      <td :data-label="$tr('Entity')">
        <RouterLink v-if="target" :to="target"
          >{{ row.entityType }} #{{ row.entityId }}</RouterLink
        >
        <template v-else>{{ row.entityType }} #{{ row.entityId }}</template>
      </td>
      <td>
        <details>
          <summary>{{ $tr("Before → After") }}</summary>
          <div v-for="(value, key) in row.changes.after" :key="key">
            <strong>{{ $tr(key) }}</strong>
            <pre
              >{{ JSON.stringify(row.changes.before[key]) }} → {{
                JSON.stringify(value)
              }}</pre>
          </div>
        </details>
      </td>
    </tr></UiTable
  >
</template>
