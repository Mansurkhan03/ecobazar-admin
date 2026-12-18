<script setup>
import { ref, watch } from "vue";
import { request } from "./api";
const props = defineProps({ variant: Object }),
  emit = defineEmits(["updated"]);
const dialog = ref(),
  delta = ref(""),
  reason = ref(""),
  note = ref(""),
  error = ref(""),
  busy = ref(false),
  retry = ref(false);
let requestKey;
function resetAttempt() {
  requestKey = undefined;
  retry.value = false;
  error.value = "";
}
watch([() => props.variant.id, delta, reason], resetAttempt);
function close() {
  resetAttempt();
  dialog.value.close();
}
async function apply() {
  if (busy.value) return;
  busy.value = true;
  try {
    requestKey ??= crypto.randomUUID();
    const updated = await request(
      "/admin/variants/" + props.variant.id + "/adjust-stock",
      "POST",
      {
        quantityDelta: delta.value,
        reason: reason.value,
        note: note.value.trim() || undefined,
      },
      requestKey,
    );
    if (!Number.isInteger(updated?.stockQuantity))
      throw Error("Missing stock confirmation.");
    close();
    emit("updated", updated);
  } catch (e) {
    retry.value = !e.status || e.status >= 500 || e.status === 408;
    error.value = retry.value
      ? "Stock change unconfirmed. Retry with the same details to check the result safely."
      : e.message;
  } finally {
    busy.value = false;
  }
}
function open() {
  resetAttempt();
  delta.value = reason.value = note.value = "";
  dialog.value.showModal();
}
</script>
<template>
  <button type="button" class="secondary" @click="open">Adjust stock</button>
  <Teleport to="body"
    ><dialog
      ref="dialog"
      aria-label="Adjust stock"
      @cancel.prevent="!busy && close()"
    >
      <form @submit.prevent="apply">
        <h2>Adjust stock · {{ variant.sku }}</h2>
        <label
          >Quantity change<input
            required
            :disabled="busy"
            type="number"
            step="1"
            v-model.number="delta"
        /></label>
        <p>
          Stock {{ variant.stockQuantity }} →
          {{ variant.stockQuantity + Number(delta) }}
        </p>
        <label
          >Reason<select required :disabled="busy" v-model="reason">
            <option disabled value="">Choose reason</option>
            <option
              v-for="r in [
                'manual_restock',
                'damaged_writeoff',
                'inventory_count',
                'manual_adjustment',
              ]"
              :key="r"
              :value="r"
            >
              {{ r.replaceAll("_", " ") }}
            </option>
          </select></label
        >
        <label
          >Note<textarea
            :disabled="busy || retry"
            v-model="note"
            maxlength="2000"
          />
        </label>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="actions">
          <button
            :disabled="busy || !delta || variant.stockQuantity + delta < 0"
          >
            {{ retry ? "Retry adjustment" : "Apply change" }}</button><button
            type="button"
            class="secondary"
            :disabled="busy"
            @click="close"
          >
            Cancel
          </button>
        </div>
      </form>
    </dialog></Teleport
  >
</template>
<style scoped>
dialog {
  border: none;
  border-radius: 16px;
  width: min(90vw, 430px);
  padding: 1.6rem;
}
dialog::backdrop {
  background: #0e302b80;
}
dialog label {
  display: block;
  margin: 1rem 0;
}
</style>
