<script setup lang="ts">
import UiModal from "../../../shared/ui/UiModal.vue";
import { ref, watch } from "vue";
import { adjustStock } from "../api";
import type { VariantDraft, StockResult } from "../product.types";
import { requestError } from "../../../shared/requestError";
const props = defineProps<{ variant: VariantDraft }>(),
  emit = defineEmits<{ updated: [result: StockResult] }>();
const isOpen = ref(false),
  delta = ref<number | "">(""),
  reason = ref(""),
  note = ref(""),
  error = ref(""),
  busy = ref(false),
  retry = ref(false);
let requestKey: string | undefined;
function resetAttempt() {
  requestKey = undefined;
  retry.value = false;
  error.value = "";
}
watch([() => props.variant.id, delta, reason], resetAttempt);
function close() {
  resetAttempt();
  isOpen.value = false;
}
async function apply() {
  if (busy.value || !props.variant.id) return;
  busy.value = true;
  try {
    requestKey ??= crypto.randomUUID();
    const updated = await adjustStock(
      props.variant.id,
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
  } catch (cause) {
    const e = requestError(cause);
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
  isOpen.value = true;
}
</script>
<template>
  <button type="button" class="secondary" @click="open">
    {{ $tr("Adjust stock") }}
  </button>
  <UiModal
    v-model="isOpen"
    :label="$tr('Adjust stock')"
    :loading="busy"
    @update:model-value="resetAttempt"
  >
    <form @submit.prevent="apply">
      <h2>{{ $tr("Adjust stock ·") }} {{ variant.sku }}</h2>
      <label
        >{{ $tr("Quantity change")
        }}<input
          required
          :disabled="busy"
          type="number"
          step="1"
          v-model.number="delta"
      /></label>
      <p>
        {{ $tr("Stock") }} {{ variant.stockQuantity }} →
        {{ Number(variant.stockQuantity) + Number(delta) }}
      </p>
      <label
        >{{ $tr("Reason")
        }}<select required :disabled="busy" v-model="reason">
          <option disabled value="">{{ $tr("Choose reason") }}</option>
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
            {{ $tr(r.replaceAll("_", " ")) }}
          </option>
        </select></label
      >
      <label
        >{{ $tr("Note")
        }}<textarea :disabled="busy || retry" v-model="note" maxlength="2000" />
      </label>
      <p v-if="error" role="alert">{{ $tr(error) }}</p>
      <div class="actions">
        <button
          :disabled="
            busy || !delta || Number(variant.stockQuantity) + delta < 0
          "
        >
          {{ $tr(retry ? "Retry adjustment" : "Apply change") }}</button><button
          type="button"
          class="secondary"
          :disabled="busy"
          @click="close"
        >
          {{ $tr("Cancel") }}
        </button>
      </div>
    </form>
  </UiModal>
</template>
<style scoped>
dialog label {
  display: block;
  margin: 1rem 0;
}
</style>
