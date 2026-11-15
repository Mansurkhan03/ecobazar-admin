<script setup>
import { ref, onMounted } from "vue";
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
async function load() {
  busy.value = true;
  error.value = "";
  data.value = null;
  try {
    data.value = await request(
      "/admin/analytics?" +
        new URLSearchParams({ from: from.value, to: to.value }),
    );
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
      <article>
        <small>Net revenue</small
        ><strong>{{ amount(data.revenue, data.currency) }}</strong>
      </article>
      <article>
        <small>Orders</small><strong>{{ data.orders }}</strong>
      </article>
      <article>
        <small>Units sold</small><strong>{{ data.units }}</strong>
      </article>
    </div>
    <section
      v-for="[heading, key] in [
        ['Revenue by date', 'revenue'],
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
        <b>{{ key === "revenue" ? amount(r[key], data.currency) : r[key] }}</b>
      </div>
    </section></template
  >
</template>
