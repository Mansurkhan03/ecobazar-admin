<script setup>
import { amount } from "../../../api";
defineProps({ entries: { type: Array, default: () => [] } });
const states = {
  1: "Created",
  2: "Completed",
  "-1": "Cancelled before payment",
  "-2": "Reversed after payment",
};
const reasons = {
  1: "Recipient unavailable",
  2: "Debit failed",
  3: "Transaction failed",
  4: "Timeout",
  5: "Refund",
  10: "Unknown error",
};
function timestamp(ms) {
  return ms ? new Date(ms).toISOString() : "—";
}
</script>
<template>
  <section aria-label="Payment transactions" class="payments">
    <h3>Payment transactions</h3>
    <p v-if="!entries.length">Waiting for the first Payme transaction.</p>
    <article v-for="entry in entries" :key="entry.providerTransactionId">
      <strong
        >{{ entry.provider === "payme" ? "Payme" : entry.provider }} ·
        {{ states[entry.state] }} ({{ entry.state }})</strong
      >
      <dl>
        <dt>Provider transaction ID</dt>
        <dd>
          <code>{{ entry.providerTransactionId }}</code>
        </dd>
        <dt>Merchant transaction</dt>
        <dd>{{ entry.id }}</dd>
        <dt>Amount</dt>
        <dd>
          {{ amount(entry.amount, entry.currency) }} · {{ entry.amount }} tiyin
          ({{ entry.currency }})
        </dd>
        <dt>Provider time</dt>
        <dd>{{ timestamp(entry.providerTimeMs) }}</dd>
        <dt>Created</dt>
        <dd>{{ timestamp(entry.createTimeMs) }}</dd>
        <dt>Performed</dt>
        <dd>{{ timestamp(entry.performTimeMs) }}</dd>
        <dt>Cancelled</dt>
        <dd>{{ timestamp(entry.cancelTimeMs) }}</dd>
        <dt>Cancellation reason</dt>
        <dd>
          {{
            entry.reason
              ? reasons[entry.reason] + " (" + entry.reason + ")"
              : "—"
          }}
        </dd>
      </dl>
    </article>
  </section>
</template>
<style scoped>
.payments article {
  margin: 1rem 0;
  padding: 1rem;
  border: 1px solid #d5e2da;
  border-radius: 12px;
}
.payments dd {
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
@media (max-width: 620px) {
  .payments dl {
    display: block;
  }
  .payments dd {
    margin: 0 0 0.75rem;
  }
}
</style>
