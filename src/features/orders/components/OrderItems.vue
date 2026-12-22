<script setup>
import { amount } from "../../../api";
defineProps({ record: Object });
</script>
<template>
  <h3>Purchased items</h3>
  <ul>
    <li v-for="i in record.items" :key="i.orderItem ?? i.id">
      {{ i.quantity }} × {{ i.name }} {{ i.variantLabel }} {{ i.sku }} ·
      {{ amount(i.amount, record.currency) }}
    </li>
  </ul>
</template>
