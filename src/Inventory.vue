<script setup>
import { ref, onMounted } from "vue";
import { can, request } from "./api";
import StockAdjustment from "./StockAdjustment.vue";
const tab = ref("low-stock"),
  items = ref([]),
  total = ref(0),
  page = ref(1),
  filters = ref({}),
  error = ref(""),
  confirmation = ref(""),
  busy = ref(false);
async function load(view = tab.value, n = 1, adjustment) {
  if (busy.value) return;
  busy.value = true;
  confirmation.value = adjustment
    ? adjustment.sku + " · Current stock: " + adjustment.stockQuantity
    : "";
  error.value = "";
  items.value = [];
  total.value = 0;
  tab.value = view;
  page.value = n;
  try {
    const query = new URLSearchParams({ ...filters.value, page: n });
    const result = await request(
      "/admin/inventory/" + view + (view === "movements" ? "?" + query : ""),
    );
    items.value = result.items;
    total.value = result.total;
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
onMounted(() => load());
</script>
<template>
  <section class="card warehouse">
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
    <p role="alert" v-if="error">{{ error }}</p>
    <p v-else-if="busy">Checking inventory…</p>
    <p v-else-if="!items.length">
      {{
        tab === "low-stock"
          ? "No low-stock variants."
          : "No matching movements."
      }}
    </p>
    <template v-else>
      <p role="status">
        {{ total }}
        {{ tab === "low-stock" ? "variants need attention" : "movements" }}
      </p>
      <div class="scroll">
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
            <tr v-for="row in items" :key="row.id">
              <td>{{ row.sku }}</td>
              <td>
                <RouterLink :to="'/products?id=' + row.productId">{{
                  row.productName
                }}</RouterLink>
                · {{ row.label }}
              </td>
              <template v-if="tab === 'low-stock'"
                ><td class="loss">{{ row.stockQuantity }}</td>
                <td>{{ row.lowStockThreshold }}</td>
                <td>
                  <StockAdjustment
                    :variant="row"
                    @updated="load(tab, page, $event)"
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
                      (row.referenceType === 'order' || row.orderId)
                    "
                    :to="'/orders?id=' + (row.orderId || row.referenceId)"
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
      <div v-if="tab === 'movements' && total > 50" class="actions">
        <button :disabled="page === 1" @click="load(tab, page - 1)">
          Previous</button
        >{{ page
        }}<button :disabled="page * 50 >= total" @click="load(tab, page + 1)">
          Next
        </button>
      </div>
    </template>
  </section>
</template>
<style scoped>
.warehouse {
  min-width: 0;
}
.scroll {
  overflow: auto;
}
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
