<script setup>
import { usePagination } from "./shared/composables/usePagination";
import PageControls from "./shared/components/PageControls.vue";
import { computed, ref } from "vue";
import { can, request } from "./api";
import StockAdjustment from "./features/products/components/StockAdjustment.vue";
const tab = ref("low-stock"),
  lowStock = ref(null),
  filters = ref({}),
  error = ref(""),
  confirmation = ref(""),
  busy = ref(false);
const { result, loadPage, restoreList, remember } = usePagination(
  "/admin/inventory/movements",
  () => filters.value,
  50,
  { tab: "movements" },
);
const list = computed(() =>
  tab.value === "movements" ? result.value : lowStock.value,
);
async function load(view = tab.value, page = 1, limit, adjustment) {
  if (busy.value) return;
  busy.value = true;
  confirmation.value = adjustment
    ? adjustment.sku + " · Current stock: " + adjustment.stockQuantity
    : "";
  error.value = "";
  tab.value = view;
  try {
    if (view === "movements") await loadPage(page, limit);
    else {
      lowStock.value = await request("/admin/inventory/low-stock");
      await remember({});
    }
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
restoreList(
  busy,
  ["sku", "productId", "variantId", "reason", "from", "to", "tab"],
  ({ tab, ...values }, page, limit) => {
    filters.value = values;
    load(tab === "movements" ? "movements" : "low-stock", page, limit);
  },
);
</script>
<template>
  <section class="card">
    <div class="actions">
      <button
        v-for="(label, key) in {
          'low-stock': 'Low stock · Kam qolganlar',
          movements: 'Movement history · Kirim-chiqim tarixi',
        }"
        :key="key"
        :class="{ secondary: tab !== key }"
        :aria-pressed="tab === key"
        :disabled="busy"
        @click="load(key)"
      >
        {{ label }}
      </button>
    </div>
    <form
      v-if="tab === 'movements'"
      class="search-ledger"
      @submit.prevent="load()"
    >
      <label
        v-for="(title, key) in {
          sku: 'SKU',
          productId: 'Product ID',
          variantId: 'Variant ID',
          reason: 'Reason',
          from: 'From (UTC)',
          to: 'To (UTC)',
        }"
        :key="key"
        >{{ title }}
        <input
          v-model="filters[key]"
          :type="['from', 'to'].includes(key) ? 'date' : 'text'"
      /></label>
      <button :disabled="busy">Filter</button>
    </form>
    <p role="status" v-if="confirmation">{{ confirmation }}</p>
    <p role="alert" v-if="error">
      {{ error }} <button class="secondary" @click="load()">Reload</button>
    </p>
    <p v-else-if="busy" role="status">Checking inventory…</p>
    <p v-else-if="tab === 'low-stock' && list?.total === 0">
      No low-stock variants.
    </p>
    <template v-else-if="list?.items.length">
      <p role="status">
        {{ list.total }}
        {{ tab === "low-stock" ? "variants need attention" : "movements" }}
      </p>
      <div class="tablewrap">
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Product / Variant</th>
              <template v-if="tab === 'low-stock'"
                ><th>Stock</th>
                <th>Threshold</th>
                <th>Action</th></template
              >
              <template v-else
                ><th>Change</th>
                <th>Balance</th>
                <th>Reason / Note</th>
                <th>Reference</th>
                <th>Actor</th>
                <th>Date</th></template
              >
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in list.items" :key="row.id">
              <td>{{ row.sku }}</td>
              <td>
                <RouterLink
                  v-if="row.productId"
                  :to="{
                    name: 'products-detail',
                    params: { id: row.productId },
                  }"
                  >{{ row.productName }}</RouterLink
                >
                <span v-else>{{ row.productName }}</span>
                · {{ row.label }}
              </td>
              <template v-if="tab === 'low-stock'"
                ><td class="loss">{{ row.stockQuantity }}</td>
                <td>{{ row.lowStockThreshold }}</td>
                <td>
                  <StockAdjustment
                    :variant="row"
                    @updated="load(tab, 1, undefined, $event)"
                  /></td
              ></template>
              <template v-else
                ><td :class="row.quantityDelta < 0 ? 'loss' : 'gain'">
                  {{ row.quantityDelta > 0 ? "+" : "" }}{{ row.quantityDelta }}
                </td>
                <td>{{ row.stockBefore }} → {{ row.stockAfter }}</td>
                <td>{{ row.reason }}<br />{{ row.note }}</td>
                <td>
                  <RouterLink
                    v-if="
                      can('orders') &&
                      ((row.referenceType === 'order' && row.referenceId) ||
                        row.orderId)
                    "
                    :to="{
                      name: 'orders-detail',
                      params: { id: row.orderId || row.referenceId },
                    }"
                    >{{ row.referenceType }} #{{ row.referenceId }}</RouterLink
                  ><span v-else
                    >{{ row.referenceType }} #{{ row.referenceId }}</span
                  >
                </td>
                <td>
                  {{ row.createdBy ? "Admin #" + row.createdBy : "System" }}
                </td>
                <td>
                  {{ new Date(row.createdAt * 1000).toLocaleString() }}
                </td></template
              >
            </tr>
          </tbody>
        </table>
      </div>
    </template>
    <PageControls
      v-if="tab === 'movements' && result && !busy && !error"
      :result="result"
      @change="(page, limit) => load(tab, page, limit)"
    />
  </section>
</template>
<style scoped>
.search-ledger {
  display: flex;
  gap: 0.65rem;
  align-items: end;
  flex-wrap: wrap;
  margin: 1rem 0;
}
.search-ledger label {
  flex: 1 1 9rem;
}
.loss {
  color: #a72323;
  font-weight: 600;
}
.gain {
  color: #167348;
  font-weight: 600;
}
td {
  min-width: 6rem;
  overflow-wrap: anywhere;
}
</style>
