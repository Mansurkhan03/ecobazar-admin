<script setup lang="ts">
import { useDeliveryZones } from "../composables/useDeliveryZones";
const zone = defineModel<number | null>({ required: true });
const { zones, error, busy, load } = useDeliveryZones();
</script>
<template>
  <select v-bind="$attrs" v-model="zone" :disabled="busy">
    <option :value="null">All zones</option>
    <option
      v-if="zone && !zones.some((z) => z.id === zone)"
      :value="zone"
      disabled
    >
      Unavailable zone #{{ zone }}
    </option>
    <option v-for="z in zones" :key="z.id" :value="z.id">
      {{ z.name }} ({{ z.code }})
    </option>
  </select>
  <small v-if="error" role="alert"
    >{{ error }} <button type="button" @click="load">Retry zones</button></small
  >
</template>
