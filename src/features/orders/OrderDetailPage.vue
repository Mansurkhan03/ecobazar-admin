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
  <p role="status" v-if="notice">{{ $tr(notice) }}</p>
  <p role="alert" v-if="error">
    {{ $tr(error) }}
    <button class="secondary" @click="reload">{{ $tr("Reload") }}</button>
  </p>
  <p v-if="busy" role="status">{{ $tr("Loading…") }}</p>
  <button v-if="error && id && !record" class="secondary" @click="backToList">
    {{ $tr("Back to list") }}
  </button>
  <section v-if="record" class="card">
    <button class="secondary" @click="backToList">
      {{ $tr("Back to list") }}
    </button>
    <h2>{{ record.number || record.id }}</h2>
    <p class="pill">{{ $tr(record.status) }}</p>
    <dl>
      <dt>{{ $tr("Customer") }}</dt>
      <dd>{{ record.customerName }} · {{ record.customerEmail }}</dd>
      <dt>{{ $tr("Delivery address") }}</dt>
      <dd>{{ record.address }}</dd>
      <dt>{{ $tr("Delivery method") }}</dt>
      <dd>{{ record.deliveryMethod }}</dd>
      <dt>{{ $tr("Payment") }}</dt>
      <dd>
        {{ $tr(record.payment === "payme" ? "Payme · " : "")
        }}{{ $tr(record.paymentStatus) }}
      </dd>
      <template v-if="record.shippedAt">
        <dt>{{ $tr("Shipment") }}</dt>
        <dd>
          {{ record.carrier }} {{ record.trackingNumber }} ·
          {{ $date(record.shippedAt * 1000, true) }}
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
