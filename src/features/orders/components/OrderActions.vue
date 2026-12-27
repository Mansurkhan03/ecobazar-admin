<script setup>
import { can } from "../../../api";
import ShipmentEditor from "./ShipmentEditor.vue";
defineProps({ record: Object, busy: Boolean });
const emit = defineEmits(["action"]);
function action(...args) {
  emit("action", ...args);
}
</script>
<template>
  <ShipmentEditor
    v-if="
      can('fulfillment') &&
      (record.allowedTransitions?.includes('ship') ||
        record.status === 'shipped')
    "
    :key="record.version"
    :order="record"
    :busy="busy"
    @action="action"
  />
  <div class="actions" v-if="can('fulfillment')">
    <button
      v-for="t in record.allowedTransitions.filter((t) => t !== 'ship')"
      :key="t"
      :disabled="busy"
      @click="action(t)"
    >
      {{ $tr(t) }}
    </button>
  </div>
</template>
