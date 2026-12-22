<script setup>
import { can } from "../../api";
import { useRecordNavigation } from "../../shared/composables/useRecordNavigation";
import { useOrderDetail } from "./composables/useOrderDetail";
import { useOrderActions } from "./composables/useOrderActions";
import OrderItems from "./components/OrderItems.vue";
import OrderSummary from "./components/OrderSummary.vue";
import OrderActions from "./components/OrderActions.vue";
import PaymentHistory from "./components/PaymentHistory.vue";
import AfterSale from "./components/AfterSale.vue";
const { id } = defineProps({ id: String });
const { backToList } = useRecordNavigation("orders");
const detail = useOrderDetail(id);
const { record, revision, busy, error, notice, reload } = detail;
const { action, recordRefund, saveAfterSale } = useOrderActions(detail);
</script>
<template>
  <p role="status" v-if="notice">{{ notice }}</p>
  <p role="alert" v-if="error">
    {{ error }}
    <button class="secondary" @click="reload">Reload</button>
  </p>
  <p v-if="busy" role="status">Loading…</p>
  <button v-if="error && id && !record" class="secondary" @click="backToList">
    Back to list
  </button>
  <section v-if="record" class="card">
    <button class="secondary" @click="backToList">Back to list</button>
    <h2>{{ record.number || record.id }}</h2>
    <p class="pill">{{ record.status }}</p>
    <dl>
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

    <OrderItems :record="record" />
    <OrderSummary :record="record" />
    <OrderActions :record="record" :busy="busy" @action="action" />
    <AfterSale
      v-if="record.status === 'delivered' && record.returns"
      :key="revision"
      :order="record"
      :busy="busy"
      :record-refund="recordRefund"
      @refresh="reload"
      @save="saveAfterSale"
    />
  </section>
</template>
