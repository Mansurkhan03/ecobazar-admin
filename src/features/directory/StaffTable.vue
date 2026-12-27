<script setup lang="ts">
import type { Staff } from "./directory.types";
import UiTable from "../../shared/ui/UiTable.vue";
import { session } from "../../api";
import { roles } from "./roles";
defineProps<{
  rows: Staff[];
  pending: boolean;
  drafts: Map<number, string[]>;
}>();
const emit = defineEmits<{
  toggle: [row: Staff, key: string, checked: boolean];
  save: [row: Staff];
}>();
function toggle(row: Staff, key: string, event: Event) {
  if (event.target instanceof HTMLInputElement)
    emit("toggle", row, key, event.target.checked);
}
</script>
<template>
  <UiTable :label="$tr('Staff')"
    ><template #head
      ><tr>
        <th>{{ $tr("Account") }}</th>
        <th>{{ $tr("Email") }}</th>
        <th>{{ $tr("Roles") }}</th>
        <th>{{ $tr("Access") }}</th>
      </tr></template
    >
    <tr v-for="row in rows" :key="row.id">
      <td :data-label="$tr('Account')">#{{ row.id }} {{ row.name }}</td>
      <td :data-label="$tr('Email')">{{ row.email }}</td>
      <td :data-label="$tr('Roles')">
        <div class="choices">
          <label v-for="(label, key) in roles" :key="key">
            <input
              type="checkbox"
              :checked="(drafts.get(row.id) ?? row.roles).includes(key)"
              @change="toggle(row, key, $event)"
              :disabled="
                pending || (session.user?.id === row.id && key === 'ROLE_ADMIN')
              "
            />{{ $tr(label) }}</label
          >
        </div>
      </td>
      <td>
        <button
          :disabled="pending || !drafts.has(row.id)"
          @click="$emit('save', row)"
        >
          {{ $tr("Save roles") }}
        </button>
      </td>
    </tr></UiTable
  >
</template>
