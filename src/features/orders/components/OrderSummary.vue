<script setup>
import { amount } from "../../../api";
defineProps({ record: Object });
</script>
<template>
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
</template>
