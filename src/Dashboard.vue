<script setup>
import "./features/dashboard/dashboard.css";
import { computed, ref, onMounted } from "vue";
import { request, amount } from "./api";
const today = new Date(),
  month = new Date(today);
month.setUTCDate(month.getUTCDate() - 29);
const iso = (d) => d.toISOString().slice(0, 10),
  from = ref(iso(month)),
  to = ref(iso(today)),
  data = ref(),
  busy = ref(false),
  error = ref("");
const financials = [
  {
    key: "netRevenue",
    label: "Sof tushum",
    title: "Net revenue",
    short: "Net",
    hint: "Gross revenue less completed refunds. A negative value means refunds exceeded collections.",
  },
  {
    key: "grossRevenue",
    label: "Yalpi tushum",
    title: "Gross revenue",
    short: "Gross",
    hint: "Payments collected after discounts, including delivery, before refunds.",
  },
  {
    key: "refundedAmount",
    label: "Qaytarilgan pullar",
    title: "Completed refunds",
    short: "Refunds",
    hint: "Completed on these dates, including refunds for earlier sales.",
  },
];
const scale = computed(() => {
  const values = data.value.series.flatMap((day) =>
    financials.map(({ key }) => day[key]),
  );
  const min = Math.min(0, ...values);
  const range = Math.max(0, ...values) - min || 1;
  return { zero: (-min / range) * 100, range };
});
function bar(value) {
  const percent = (value / scale.value.range) * 100;
  return {
    left: scale.value.zero + Math.min(0, percent) + "%",
    width: Math.abs(percent) + "%",
  };
}
async function load() {
  busy.value = true;
  error.value = "";
  data.value = null;
  try {
    const report = await request(
      "/admin/analytics?" +
        new URLSearchParams({ from: from.value, to: to.value }),
    );
    if (
      [report, ...report.series].some((row) =>
        financials.some(({ key }) => !Number.isSafeInteger(row[key])),
      )
    )
      throw Error(
        "The report is missing valid revenue amounts. Check the API version.",
      );
    data.value = report;
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
function width(value, rows, key) {
  return (
    (Math.max(0, value) / Math.max(1, ...rows.map((r) => r[key]))) * 100 + "%"
  );
}
onMounted(load);
</script>
<template>
  <form class="toolbar" @submit.prevent="load">
    <label>From<input type="date" required v-model="from" :max="to" /></label
    ><label
      >Through<input type="date" required v-model="to" :min="from" /></label
    ><button :disabled="busy">Apply dates</button>
  </form>
  <p role="status" v-if="busy">Loading overview…</p>
  <p role="alert" v-if="error">{{ error }}</p>
  <template v-if="data"
    ><p class="muted">{{ data.timezone }} · {{ data.currency }}</p>
    <div class="metrics">
      <article
        v-for="metric in financials"
        :key="metric.key"
        :data-metric="metric.key"
        :title="metric.hint"
      >
        <span>{{ metric.label }}</span>
        <small>{{ metric.title }}</small>
        <strong>{{ amount(data[metric.key], data.currency) }}</strong>
      </article>
      <article data-metric="orders">
        <small>Orders</small><strong>{{ data.orders }}</strong>
      </article>
      <article data-metric="units">
        <small>Units sold</small><strong>{{ data.units }}</strong>
      </article>
    </div>
    <section class="card" aria-labelledby="revenue-title">
      <h2 id="revenue-title">Revenue by date</h2>
      <p class="muted">
        Net revenue is gross collections minus refunds completed on each
        {{ data.timezone }} date.
      </p>
      <p v-if="!data.series.length">No activity in this period.</p>
      <div class="revenue-day" v-for="day in data.series" :key="day.date">
        <time :datetime="day.date">{{ day.date }}</time>
        <div
          v-for="metric in financials"
          :key="metric.key"
          class="chart-row"
          :data-metric="metric.key"
          :class="{ negative: day[metric.key] < 0 }"
          :title="metric.title + ' · ' + amount(day[metric.key], data.currency)"
        >
          <span>{{ metric.short }}</span>
          <div class="track" aria-hidden="true">
            <i :style="bar(day[metric.key])" />
            <span
              v-if="scale.zero"
              class="zero"
              :style="{ left: scale.zero + '%' }"
            />
          </div>
          <b>{{ amount(day[metric.key], data.currency) }}</b>
        </div>
      </div>
    </section>
    <section
      v-for="[heading, key] in [
        ['Orders by date', 'orders'],
        ['Popular products', 'units'],
      ]"
      :key="key"
      class="card"
    >
      <h2>{{ heading }}</h2>
      <p v-if="!(key === 'units' ? data.products : data.series).length">
        No sales in this period.
      </p>
      <div
        class="chart-row"
        v-for="r in key === 'units' ? data.products : data.series"
        :key="r.id || r.date"
      >
        <span>{{ r.name || r.date }}</span>
        <div class="track">
          <i
            :style="{
              width: width(
                r[key],
                key === 'units' ? data.products : data.series,
                key,
              ),
            }"
          />
        </div>
        <b>{{ r[key] }}</b>
      </div>
    </section></template
  >
</template>
