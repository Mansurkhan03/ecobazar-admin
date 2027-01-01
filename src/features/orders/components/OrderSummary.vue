<script setup>
import { amount } from "../../../api";
defineProps({ record: Object });
</script>
<template>
  <template v-if="record.promoCode">
    <p>
      {{ $tr("Subtotal ·") }}
      {{ amount(record.subtotalBeforeDiscount, record.currency) }}
    </p>
    <p style="color: var(--positive, #117339)">
      {{ $tr("Discount (") }}{{ record.promoCode }}) ·
      {{ amount(-record.discountAmount, record.currency) }}
    </p>
  </template>
  <p>
    {{ $tr("Delivery ·") }} {{ amount(record.deliveryFee, record.currency) }}
  </p>
  <strong
    >{{ $tr("Total ·") }} {{ amount(record.total, record.currency) }}</strong
  >
</template>
