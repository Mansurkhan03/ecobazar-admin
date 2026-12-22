<script setup>
import { defaultCurrency } from "../settings/useStoreSettings";
import { ref, inject, onMounted } from "vue";
import { useRecordNavigation } from "../../shared/composables/useRecordNavigation";
import { useRequestState } from "../../shared/composables/useRequestState";
import ProductForm from "./components/ProductForm.vue";
import { getProduct } from "./api";
const { id } = defineProps({ id: String });
const { backToList } = useRecordNavigation("products");
const announce = inject("announceRecordChange");
const { busy, error, run } = useRequestState();
const record = ref(null);
function reload() {
  return run(async () => {
    record.value = id
      ? await getProduct(id)
      : { currency: await defaultCurrency() };
  });
}
onMounted(reload);
function saved() {
  announce("Changes saved.");
  backToList();
}
</script>
<template>
  <p v-if="busy" role="status">Loading…</p>
  <p v-if="error" role="alert">
    {{ error }} <button class="secondary" @click="reload">Reload</button>
    <button class="secondary" @click="backToList">Back to list</button>
  </p>
  <ProductForm
    v-if="record"
    :record="record"
    @saved="saved"
    @close="backToList"
  />
</template>
