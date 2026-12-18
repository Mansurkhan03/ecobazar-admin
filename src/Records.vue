<script setup>
import { ref, onMounted } from "vue";
import { can, request, itemPath, amount } from "./api";
import { schemas, filters } from "./resources";
import Editor from "./Editor.vue";
import ShipmentEditor from "./ShipmentEditor.vue";
import AfterSale from "./AfterSale.vue";
import PaymentHistory from "./PaymentHistory.vue";
const { resource } = defineProps({ resource: String });
const list = ref([]),
  record = ref(null),
  busy = ref(false),
  error = ref(""),
  notice = ref(""),
  q = ref(""),
  status = ref(""),
  page = ref(1),
  total = ref(0),
  key = ref(0);
const isOrder = resource === "orders" || resource === "returns";
const collection = "/admin/" + resource,
  states = filters[resource];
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
async function fetchList() {
  record.value = null;
  if (resource === "settings") {
    record.value = await request(collection);
    key.value++;
    return;
  }
  const result = await request(
    collection +
      "?" +
      new URLSearchParams({
        q: q.value,
        status: status.value,
        page: page.value,
        limit: 20,
      }),
  );
  list.value = result.items;
  total.value = result.total;
}
function reload() {
  return run(fetchList);
}
function label(r) {
  return r.name || r.title || r.number || r.reference || r.productName || r.id;
}
function detail(r) {
  return run(async () => {
    record.value = await request(
      itemPath(isOrder ? "orders" : resource, r.orderId ?? r.id),
    );
    key.value++;
    notice.value = "";
  });
}
async function saved() {
  notice.value = "Changes saved.";
  await reload();
}
function search() {
  page.value = 1;
  reload();
}
async function remove(r) {
  if (!confirm("Delete " + label(r) + "?")) return;
  await run(async () => {
    await request(itemPath(resource, r.id), "DELETE");
    notice.value = "Record deleted.";
    await fetchList();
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
import { useRoute } from "vue-router";
const route = useRoute();
onMounted(() =>
  route.query.id && ["orders", "products"].includes(resource)
    ? detail({ id: route.query.id })
    : reload(),
);
</script>
<template>
  <p role="status" v-if="notice">{{ notice }}</p>
  <p role="alert" v-if="error">
    {{ error }}
    <button
      class="secondary"
      @click="record ? detail(record) : reload()"
      v-if="!record || record.id != null"
    >
      Reload
    </button>
  </p>
  <p v-if="busy" role="status">Loading…</p>
  <Editor
    v-if="record && schemas[resource]"
    :key="key"
    :resource="resource"
    :record="record"
    @saved="saved"
    @close="reload"
  />
  <section v-else-if="record" class="card">
    <button class="secondary" @click="reload">Back to list</button>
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
        @refresh="detail(record)"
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
  <template v-else-if="resource !== 'settings'"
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
        @click="
          record = {};
          key++;
          notice = '';
        "
      >
        Create new
      </button>
    </form>
    <div class="card tablewrap" v-if="list.length">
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
          <tr v-for="r in list" :key="r.id">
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
              <button class="secondary" :disabled="busy" @click="detail(r)">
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
    <p v-else-if="!busy && !error" class="card">No matching records.</p>
    <div class="pager" v-if="total > 20">
      <button
        :disabled="busy || page <= 1"
        @click="
          page--;
          reload();
        "
      >
        Previous</button
      >Page {{ page }} of {{ Math.ceil(total / 20)
      }}<button
        :disabled="busy || page * 20 >= total"
        @click="
          page++;
          reload();
        "
      >
        Next
      </button>
    </div></template
  >
</template>
