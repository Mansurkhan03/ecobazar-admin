<script setup>
import Records from "../../shared/components/Records.vue";
</script>
<template>
  <Records
    heading="Order number"
    resource="returns"
    detail-key="orderId"
    detail-target="orders"
    ><template #suffix="{ row }"> · Return #{{ row.id }}</template></Records
  >
</template>
