<script setup>
import { reactive } from "vue";
const props = defineProps({ order: Object, busy: Boolean });
const emit = defineEmits(["action"]);
const fields = reactive({
  carrier: props.order.carrier || "",
  trackingNumber: props.order.trackingNumber || "",
  trackingUrl:
    props.order.trackingUrl !== props.order.orderUrl
      ? props.order.trackingUrl || ""
      : "",
});
function submit() {
  const changes = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value.trim() || props.order[key]) changes[key] = value.trim() || null;
  }
  emit(
    "action",
    props.order.status === "shipped" ? "tracking" : "ship",
    changes,
  );
}
</script>
<template>
  <form @submit.prevent="submit">
    <h3>{{ $tr("Shipment") }}</h3>
    <label
      >{{ $tr("Carrier") }}<input v-model="fields.carrier" maxlength="255"
    /></label>
    <label
      >{{ $tr("Tracking number")
      }}<input v-model="fields.trackingNumber" maxlength="255"
    /></label>
    <label
      >{{ $tr("Tracking URL")
      }}<input
        v-model="fields.trackingUrl"
        type="url"
        pattern="[Hh][Tt][Tt][Pp][Ss]?://.+"
        maxlength="2048"
        placeholder="https://"
    /></label>
    <p v-if="order.status !== 'shipped'">
      {{ $tr("Confirming shipment emails the customer a tracking link.") }}
    </p>
    <button :disabled="busy">
      {{ $tr(order.status === "shipped" ? "Update tracking" : "ship") }}
    </button>
  </form>
</template>
<style scoped>
form {
  margin: 1rem 0;
  padding: 1rem;
  border: 1px solid #d9e7de;
  border-radius: 12px;
}
label {
  margin-bottom: 0.75rem;
}
</style>
