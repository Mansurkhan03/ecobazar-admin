<script setup lang="ts">
import type { OrderDetail } from "../order.types";
import { amount } from "../../../api";
defineProps<{ record: OrderDetail }>();
</script>
<template>
  <h3>{{ $tr("Purchased items") }}</h3>
  <ul>
    <li v-for="i in record.items" :key="i.orderItem ?? i.id">
      {{ $num(i.quantity) }} × {{ i.name }} {{ i.variantLabel }} {{ i.sku }} ·
      {{ amount(i.amount, record.currency) }}
    </li>
  </ul>
</template>
