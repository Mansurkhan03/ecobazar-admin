<script setup>
import { usePagination } from "./pagination";
import PageControls from "./PageControls.vue";
import { ref, onMounted, inject } from "vue";
import { useRecordNavigation } from "./recordNavigation";
import { can, request, itemPath, amount } from "./api";
import { schemas, filters } from "./resources";
import Editor from "./Editor.vue";
import ShipmentEditor from "./ShipmentEditor.vue";
import AfterSale from "./AfterSale.vue";
import PaymentHistory from "./PaymentHistory.vue";
const { resource, id, creating } = defineProps({
  resource: String,
  id: String,
  creating: Boolean,
});
const { openRecord, backToList } = useRecordNavigation(resource);
const announce = inject("announceRecordChange");
const isList = !creating && !id && resource !== "settings";
const record = ref(null),
  busy = ref(false),
  error = ref(""),
  notice = ref(""),
  q = ref(""),
  status = ref(""),
  key = ref(0);
const isOrder = resource === "orders" || resource === "returns";
const collection = "/admin/" + resource,
  states = filters[resource];
const { result, loadPage, restoreList, reloadAfterDelete } = usePagination(
  collection,
  () => ({ q: q.value, status: status.value }),
  20,
);
async function run(fn) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    await fn();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
async function fetchDetail() {
  record.value = await request(id ? itemPath(resource, id) : collection);
  key.value++;
}
function reload() {
  return run(isList ? () => loadPage() : fetchDetail);
}
function changePage(page, limit) {
  return run(() => loadPage(page, limit));
}
function label(r) {
  return r.name || r.title || r.number || r.reference || r.productName || r.id;
}
function saved() {
  if (resource === "settings") {
    notice.value = "Changes saved.";
    reload();
    return;
  }
  announce("Changes saved.");
  backToList();
}
function search() {
  changePage(1);
}
async function remove(r) {
  if (!confirm("Delete " + label(r) + "?")) return;
  await run(async () => {
    await request(itemPath(resource, r.id), "DELETE");
    if (!isList) {
      announce("Record deleted.");
      backToList();
      return;
    }
    notice.value = "Record deleted.";
    await reloadAfterDelete();
  });
}
async function recordRefund(body, requestKey) {
  if (busy.value) throw Error("Order update in progress.");
  busy.value = true;
  error.value = notice.value = "";
  try {
    const refund = await request(
      itemPath("orders", record.value.id) + "/refunds",
      "POST",
      body,
      requestKey,
    );
    if (!refund?.id) throw Error("Missing refund confirmation.");
  } finally {
    busy.value = false;
  }
}
async function saveAfterSale(path, method, body) {
  await run(async () => {
    await request(path, method, body);
    record.value = await request(itemPath("orders", record.value.id));
    key.value++;
    notice.value = "Order updated.";
  });
}
async function action(value, changes = {}) {
  const r = record.value;
  if (!confirm("Confirm " + value + "?")) return;
  await run(async () => {
    const path = itemPath(isOrder ? "orders" : resource, r.id);
    try {
      await request(
        path + (isOrder ? "/transitions" : "/moderation"),
        "POST",
        isOrder
          ? { transition: value, version: r.version, ...changes }
          : { decision: value },
      );
    } catch (e) {
      if (e.status === 409) {
        record.value = await request(path);
        throw Error(
          "This record changed. Review the latest status before continuing.",
        );
      }
      throw e;
    }
    notice.value = "Status updated.";
    record.value = await request(path);
  });
}
function stateOf(r) {
  if (r.status) return r.status;
  if ("published" in r) return r.published ? "Published" : "Draft";
  if ("visible" in r) return r.visible ? "Visible" : "Hidden";
  return r.enabled ? "Enabled" : "Disabled";
}
if (isList)
  restoreList(busy, ["search", "q", "status"], (query, page, limit) => {
    q.value = query.search || query.q || "";
    status.value = states?.includes(query.status) ? query.status : "";
    changePage(page, limit);
  });
onMounted(() => {
  if (creating) record.value = {};
  else if (!isList) reload();
});
</script>
<template>
  <p role="status" v-if="notice">{{ notice }}</p>
  <p role="alert" v-if="error">
    {{ error }}
    <button
      class="secondary"
      @click="reload"
      v-if="!record || record.id != null"
    >
      Reload
    </button>
  </p>
  <p v-if="busy" role="status">Loading…</p>
  <button v-if="error && id && !record" class="secondary" @click="backToList">
    Back to list
  </button>
  <Editor
    v-if="record && schemas[resource]"
    :key="key"
    :resource="resource"
    :record="record"
    @saved="saved"
    @close="backToList"
  />
  <section v-else-if="record" class="card">
    <button class="secondary" @click="backToList">Back to list</button>
    <h2>{{ label(record) }}</h2>
    <p class="pill">{{ record.status }}</p>
    <template v-if="isOrder"
      ><dl>
        <dt>Customer</dt>
        <dd>{{ record.customerName }} · {{ record.customerEmail }}</dd>
        <dt>Delivery address</dt>
        <dd>{{ record.address }}</dd>
        <dt>Delivery method</dt>
        <dd>{{ record.deliveryMethod }}</dd>
        <dt>Payment</dt>
        <dd>
          {{ record.payment === "payme" ? "Payme · " : ""
          }}{{ record.paymentStatus }}
        </dd>
        <template v-if="record.shippedAt">
          <dt>Shipment</dt>
          <dd>
            {{ record.carrier }} {{ record.trackingNumber }} ·
            {{ new Date(record.shippedAt * 1000).toLocaleString() }}
          </dd>
        </template>
      </dl>
      <PaymentHistory
        v-if="can('payments') && record.payment === 'payme'"
        :entries="record.transactions"
      />
      <h3>Purchased items</h3>
      <ul>
        <li v-for="i in record.items" :key="i.orderItem ?? i.id">
          {{ i.quantity }} × {{ i.name }} {{ i.variantLabel }} {{ i.sku }} ·
          {{ amount(i.amount, record.currency) }}
        </li>
      </ul>
      <template v-if="record.promoCode">
        <p>
          Subtotal ·
          {{ amount(record.subtotalBeforeDiscount, record.currency) }}
        </p>
        <p style="color: #117339">
          Discount ({{ record.promoCode }}) ·
          {{ amount(-record.discountAmount, record.currency) }}
        </p>
      </template>
      <p>Delivery · {{ amount(record.deliveryFee, record.currency) }}</p>
      <strong>Total · {{ amount(record.total, record.currency) }}</strong>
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
      <AfterSale
        v-if="record.status === 'delivered' && record.returns"
        :key="key"
        :order="record"
        :busy="busy"
        :record-refund="recordRefund"
        @refresh="reload"
        @save="saveAfterSale"
      />
      <div class="actions" v-if="can('fulfillment')">
        <button
          v-for="t in record.allowedTransitions.filter((t) => t !== 'ship')"
          :key="t"
          :disabled="busy"
          @click="action(t)"
        >
          {{ t }}
        </button>
      </div></template
    >
    <template v-else
      ><p>{{ record.author }} · {{ record.rating }} / 5</p>
      <blockquote>{{ record.comment }}</blockquote>
      <div class="actions">
        <button
          v-for="d in record.allowedDecisions"
          :key="d"
          :disabled="busy"
          @click="action(d)"
        >
          {{ d }}</button><button
          v-if="record.canDelete"
          class="danger"
          :disabled="busy"
          @click="remove(record)"
        >
          Delete review
        </button>
      </div></template
    >
  </section>
  <template v-else-if="isList"
    ><form class="toolbar" @submit.prevent="search">
      <label
        >Search<input
          v-model="q"
          type="search"
          placeholder="Search records" /></label
      ><label v-if="states"
        >Status<select v-model="status">
          <option value="">All statuses</option>
          <option v-for="s in states" :key="s">{{ s }}</option>
        </select></label
      ><button :disabled="busy">Search</button
      ><button
        v-if="schemas[resource]"
        class="secondary"
        type="button"
        :disabled="busy"
        @click="openRecord()"
      >
        Create new
      </button>
    </form>
    <div class="card tablewrap" v-if="!busy && !error && result?.items.length">
      <table>
        <thead>
          <tr>
            <th>{{ isOrder ? "Order number" : "Name" }}</th>
            <th>Status</th>
            <th v-if="resource === 'products'">Stock</th>
            <th v-if="resource === 'reviews'">Rating</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in result.items" :key="r.id">
            <td>
              {{ label(r) }}
              <span v-if="resource === 'returns'">· Return #{{ r.id }}</span>
            </td>
            <td>
              <span class="pill">{{ stateOf(r) }}</span>
            </td>
            <td v-if="resource === 'products'">
              <template v-if="r.variants?.length > 1"
                ><div v-for="v in r.variants" :key="v.id">
                  {{ v.label }} · {{ v.stockQuantity }}
                  <small v-if="!v.isActive">Inactive</small>
                </div></template
              ><template v-else>{{ r.stock }}</template>
            </td>
            <td v-if="resource === 'reviews'">{{ r.rating }} / 5</td>
            <td>
              <button
                class="secondary"
                :disabled="busy"
                @click="
                  resource === 'returns'
                    ? openRecord(r.orderId, 'orders')
                    : openRecord(r.id)
                "
              >
                {{ schemas[resource] ? "Edit" : "View" }}
              </button>
              <button
                v-if="r.canDelete && schemas[resource]"
                class="danger"
                :disabled="busy"
                @click="remove(r)"
              >
                Delete
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <PageControls
      v-if="result && !busy && !error"
      :result="result"
      @change="changePage"
  /></template>
</template>
