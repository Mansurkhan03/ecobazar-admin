<script setup>
import { computed } from "vue";
const props = defineProps({ series: Array, from: String, to: String });
const chart = computed(() => {
  const days = new Map(
    props.series.map((day) => [Date.parse(day.date), day.netRevenue]),
  );
  const values = [];
  for (
    let date = Date.parse(props.from);
    date <= Date.parse(props.to);
    date += 86400000
  )
    values.push(days.get(date) ?? 0);
  const low = Math.min(0, ...values),
    high = Math.max(0, ...values);
  const y = (value) => 110 - (100 * (value - low)) / (high - low || 1);
  const points = values.map((value, i) => [
    values.length === 1 ? 300 : (i * 600) / (values.length - 1),
    y(value),
  ]);
  let path = "M" + points[0];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i - 1],
      [x2, y2] = points[i],
      mid = (x1 + x2) / 2;
    path += " C" + mid + "," + y1 + " " + mid + "," + y2 + " " + x2 + "," + y2;
  }
  return {
    path,
    zero: y(0),
    single: points.length === 1 ? points[0][1] : null,
  };
});
</script>
<template>
  <svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="income" x2="0" y2="1">
        <stop stop-color="#009675" stop-opacity=".2" />
        <stop offset="1" stop-color="#009675" stop-opacity=".015" />
      </linearGradient>
    </defs>
    <path
      :d="'M0 ' + chart.zero + ' H600'"
      stroke="#d4dfe2"
      stroke-dasharray="5 5"
    />
    <circle
      v-if="chart.single !== null"
      cx="300"
      :cy="chart.single"
      r="5"
      fill="#009675"
    />
    <template v-else>
      <path
        :d="chart.path + ' L600 ' + chart.zero + ' H0 Z'"
        fill="url(#income)"
      />
      <path
        :d="chart.path"
        fill="none"
        stroke="#009675"
        stroke-width="2"
        vector-effect="non-scaling-stroke"
      />
    </template>
  </svg>
  <div class="period">
    <span>{{ $date(from) }}</span><span v-if="to !== from">{{
      $date(to)
    }}</span>
  </div>
</template>
<style scoped>
svg {
  display: block;
  width: 100%;
  height: 124px;
  margin-top: 10px;
}
.period {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--muted);
}
</style>
