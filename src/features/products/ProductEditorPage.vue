<script setup lang="ts">
import { defaultCurrency } from "../settings/useStoreSettings";
import { ref, inject, onMounted } from "vue";
import { useRecordNavigation } from "../../shared/composables/useRecordNavigation";
import { useRequestState } from "../../shared/composables/useRequestState";
import ProductForm from "./components/ProductForm.vue";
import { getProduct } from "./api";
import type { ProductRecord } from "./product.types";
const { id } = defineProps<{ id?: string }>();
const { backToList } = useRecordNavigation("products");
const announce = inject<(message: string) => void>("announceRecordChange");
const { busy, error, run } = useRequestState();
const record = ref<ProductRecord | null>(null);
function reload() {
  return run(async () => {
    record.value = id
      ? await getProduct(id)
      : { currency: await defaultCurrency() };
  });
}
onMounted(reload);
function saved() {
  announce?.("Changes saved.");
  backToList();
}
</script>
<template>
  <p v-if="busy" role="status">{{ $tr("Loading…") }}</p>
  <p v-if="error" role="alert">
    {{ $tr(error) }}
    <button class="secondary" @click="reload">{{ $tr("Reload") }}</button>
    <button class="secondary" @click="backToList">
      {{ $tr("Back to list") }}
    </button>
  </p>
  <ProductForm
    v-if="record"
    :record="record"
    @saved="saved"
    @close="backToList"
  />
</template>
