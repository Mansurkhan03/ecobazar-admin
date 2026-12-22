<script setup>
import { computed, reactive, ref, watch } from "vue";
import { amount, can, session } from "../../../api";
const props = defineProps({
  order: Object,
  busy: Boolean,
  recordRefund: Function,
});
const emit = defineEmits(["save", "refresh"]);
const inspections = reactive(
  props.order.returns.map((entry) => ({
    ...entry,
    inspectionNotes: entry.inspectionNotes || "",
    items: entry.items.map((item) => ({ ...item, conditionStatus: "" })),
  })),
);
const references = reactive({});
const linked = computed(() =>
  props.order.returns.filter(
    (entry) =>
      entry.receivedAt &&
      !props.order.refunds.some(
        (refund) => refund.returnId === entry.id && refund.status !== "failed",
      ),
  ),
);
const payme = props.order.payment === "payme";
function emptyRefund() {
  return {
    amount: null,
    returnId: "",
    reason: "",
    provider: payme ? "payme" : "cod",
    status: "pending",
    providerRefundId: "",
  };
}
const draft = reactive(emptyRefund());
const attempt = "admin.refund." + session.user.id + "." + props.order.id;
const savedKey = sessionStorage.getItem(attempt);
let requestKey = savedKey;
const isSubmitting = ref(false);
const confirmed = ref(false);
const retry = ref(!!savedKey);
const conflict = ref(false);
const refundError = ref("");
const intent = computed(() =>
  JSON.stringify([
    draft.amount,
    draft.provider,
    draft.returnId,
    draft.reason.trim(),
  ]),
);
let submittedIntent;
function resetAttempt() {
  sessionStorage.removeItem(attempt);
  requestKey = submittedIntent = undefined;
  retry.value = conflict.value = false;
  refundError.value = "";
}
watch(intent, (current) => {
  if (
    submittedIntent &&
    submittedIntent !== current &&
    !isSubmitting.value &&
    !conflict.value
  )
    resetAttempt();
});
function cancelRefund() {
  const refresh = retry.value || conflict.value;
  resetAttempt();
  Object.assign(draft, emptyRefund());
  if (refresh) emit("refresh");
}
function transition(entry, step) {
  const body = {
    transition: step,
    inspectionNotes: entry.inspectionNotes.trim() || undefined,
  };
  if (step === "receive") {
    body.items = entry.items.map(({ orderItem, conditionStatus }) => ({
      orderItem,
      conditionStatus,
    }));
    if (!confirm("Confirm receipt? Only resellable items will be restocked."))
      return;
  }
  emit("save", "/admin/returns/" + entry.id + "/transitions", "POST", body);
}
async function record() {
  if (props.busy || isSubmitting.value || confirmed.value || conflict.value)
    return;
  if (!confirm("Record this refund? The store will not transfer funds."))
    return;
  isSubmitting.value = true;
  refundError.value = "";
  try {
    requestKey ??= crypto.randomUUID();
    submittedIntent = intent.value;
    sessionStorage.setItem(attempt, requestKey);
    await props.recordRefund(
      {
        ...draft,
        currency: props.order.currency,
        reason: draft.reason.trim(),
        returnId: draft.returnId || undefined,
        providerRefundId: draft.providerRefundId.trim() || undefined,
      },
      requestKey,
    );
    confirmed.value = true;
    resetAttempt();
    emit("refresh");
  } catch (error) {
    conflict.value = error.status === 409;
    retry.value = !error.status || error.status >= 500 || error.status === 408;
    refundError.value = retry.value
      ? "Refund unconfirmed. Retry with the same details to check the original result."
      : error.message;
  } finally {
    isSubmitting.value = false;
  }
}
function resolve(entry, status) {
  if (!confirm("Mark refund #" + entry.id + " " + status + "?")) return;
  emit("save", "/admin/refunds/" + entry.id, "PATCH", {
    status,
    providerRefundId: references[entry.id]?.trim() || undefined,
  });
}
</script>
<template>
  <section class="after">
    <template v-if="can('fulfillment')"
      ><h3>Returns &amp; inspection</h3>
      <p v-if="!inspections.length">No returns requested.</p>
      <article v-for="entry in inspections" :key="entry.id">
        <strong>Return #{{ entry.id }} · {{ entry.status }}</strong>
        <p>
          {{ new Date(entry.requestedAt * 1000).toLocaleString() }} ·
          {{ entry.customerNotes }}
        </p>
        <form @submit.prevent="transition(entry, 'receive')">
          <div v-for="item in entry.items" :key="item.orderItem">
            <p>
              {{ item.quantity }} × {{ item.name }} {{ item.variantLabel }} ·
              {{ item.reason }}
            </p>
            <label v-if="entry.status === 'approved'"
              >Condition · {{ item.name }} {{ item.variantLabel }}
              <select required v-model="item.conditionStatus">
                <option disabled value="">Select condition</option>
                <option value="resellable">
                  Resellable (yaroqli) · add to stock
                </option>
                <option value="damaged">Damaged · do not restock</option>
              </select>
            </label>
            <p v-else-if="entry.receivedAt">
              {{
                item.restockedAt
                  ? "Resellable · restocked"
                  : "Damaged · excluded from stock"
              }}
            </p>
          </div>
          <label
            v-if="['requested', 'approved', 'received'].includes(entry.status)"
            >Inspection notes<textarea
              v-model="entry.inspectionNotes"
              maxlength="2000"
            />
          </label>
          <p v-else-if="entry.inspectionNotes">{{ entry.inspectionNotes }}</p>
          <div class="actions">
            <template v-if="entry.status === 'requested'">
              <button
                type="button"
                :disabled="busy"
                @click="transition(entry, 'approve')"
              >
                Approve
              </button>
              <button
                type="button"
                class="danger"
                :disabled="busy"
                @click="transition(entry, 'reject')"
              >
                Reject
              </button>
            </template>
            <button v-if="entry.status === 'approved'" :disabled="busy">
              Mark received
            </button>
            <button
              v-if="entry.status === 'received'"
              type="button"
              :disabled="busy"
              @click="transition(entry, 'complete')"
            >
              Complete return
            </button>
          </div>
        </form>
      </article> </template
    ><template v-if="can('refunds')"
      ><h3>Refunds</h3>
      <dl>
        <dt>Paid</dt>
        <dd>{{ amount(order.paid, order.currency) }}</dd>
        <dt>Refunded</dt>
        <dd>{{ amount(order.refunded, order.currency) }}</dd>
        <dt>Pending</dt>
        <dd>{{ amount(order.pendingRefund, order.currency) }}</dd>
        <dt>Remaining refundable</dt>
        <dd>
          {{ amount(order.remainingRefundable, order.currency) }} ·
          {{ order.remainingRefundable }}
          {{ order.currency === "UZS" ? "tiyin" : "minor units" }}
        </dd>
      </dl>
      <article v-for="refund in order.refunds" :key="refund.id">
        <strong
          >Refund #{{ refund.id }} · {{ refund.status }} ·
          {{ amount(refund.amount, refund.currency) }}</strong
        >
        <p>
          {{ refund.provider }} · {{ refund.reason }}
          <span v-if="refund.returnId">· Return #{{ refund.returnId }}</span>
        </p>
        <p>
          Recorded by #{{ refund.createdBy }} ·
          {{ new Date(refund.createdAt * 1000).toLocaleString() }}
        </p>
        <p v-if="refund.providerRefundId">
          Reference · {{ refund.providerRefundId }}
        </p>
        <p v-if="refund.paymentTransactionId">
          Merchant transaction #{{ refund.paymentTransactionId }}
        </p>
        <form
          v-if="refund.status === 'pending'"
          @submit.prevent="resolve(refund, 'completed')"
        >
          <label v-if="!refund.providerRefundId"
            >Settlement reference<input
              v-model="references[refund.id]"
              :required="payme"
              maxlength="255"
          /></label>
          <div class="actions">
            <button :disabled="busy">Mark completed</button>
            <button
              type="button"
              class="secondary"
              :disabled="busy"
              @click="resolve(refund, 'failed')"
            >
              Mark failed
            </button>
          </div>
        </form>
      </article>
      <p role="status" v-if="confirmed">
        Refund recorded. Refresh the order to see the latest balance.
      </p>
      <form
        v-else-if="order.remainingRefundable > 0 || retry"
        @submit.prevent="record"
      >
        <h4>Record a refund</h4>
        <p>
          Record external payments here. No funds are transferred by this form.
        </p>
        <p v-if="retry && !refundError" role="status">
          A previous refund is unconfirmed. Check the ledger before re-entering
          the original details or cancelling.
        </p>
        <fieldset :disabled="busy || isSubmitting || conflict">
          <legend>Refund details</legend>
          <label
            >Amount ({{
              order.currency === "UZS" ? "tiyin" : "minor units"
            }})<input
              type="number"
              required
              min="1"
              :max="order.remainingRefundable"
              v-model.number="draft.amount"
          /></label>
          <label
            >Method<select v-model="draft.provider">
              <option v-if="payme" value="payme">Payme</option>
              <template v-else
                ><option value="cod">Cash</option>
                <option value="manual">Manual transfer</option></template
              >
            </select></label
          >
          <label
            >Refund status<select
              :disabled="retry && !!submittedIntent"
              v-model="draft.status"
            >
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select></label
          >
          <label v-if="linked.length"
            >Linked return<select v-model="draft.returnId">
              <option value="">Order only</option>
              <option v-for="r in linked" :key="r.id" :value="r.id">
                Return #{{ r.id }}
              </option>
            </select></label
          >
          <label
            >Refund reason<input
              required
              maxlength="1000"
              v-model="draft.reason"
          /></label>
          <label
            >Provider refund reference<input
              maxlength="255"
              :required="payme && draft.status === 'completed'"
              :disabled="retry && !!submittedIntent"
              v-model="draft.providerRefundId"
          /></label>
        </fieldset>
        <p role="alert" v-if="refundError">{{ refundError }}</p>
        <div class="actions">
          <button
            v-if="!conflict && order.remainingRefundable > 0"
            :disabled="busy || isSubmitting"
          >
            {{ retry ? "Retry refund" : "Record refund" }}
          </button>
          <button
            v-if="draft.amount || draft.reason || retry || conflict"
            class="secondary"
            type="button"
            :disabled="busy || isSubmitting"
            @click="cancelRefund"
          >
            {{ conflict ? "Review order" : "Cancel refund" }}
          </button>
        </div>
      </form>
    </template>
  </section>
</template>
<style scoped>
.after {
  margin-top: 1.5rem;
  overflow-wrap: anywhere;
}
article,
.after > form {
  border: 1px solid #d9e7de;
  padding: 1rem;
  border-radius: 12px;
  margin: 1rem 0;
}
fieldset {
  border: 0;
  padding: 0;
  margin: 0;
  min-width: 0;
}
legend {
  font-weight: 600;
  margin-bottom: 0.5rem;
}
form,
fieldset {
  display: grid;
  gap: 0.8rem;
}
dd {
  font-variant-numeric: tabular-nums;
}
</style>
