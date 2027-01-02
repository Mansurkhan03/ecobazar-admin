<script setup>
import { ref, watch } from "vue";
import { request } from "../../api";
const props = defineProps({ category: Boolean });
const model = defineModel();
const emit = defineEmits(["choose"]);
const term = ref(""),
  items = ref([]),
  error = ref(""),
  selected = ref();
watch(
  [term, () => props.category],
  ([value, category], _, cleanup) => {
    let active = true;
    const resource = category ? "categories" : "products";
    const timer = setTimeout(async () => {
      try {
        const result = await request(
          "/admin/" + resource + "?limit=30&q=" + encodeURIComponent(value),
        );
        if (!active) return;
        items.value = result.items;
        error.value = "";
        if (model.value && !selected.value) {
          const row =
            items.value.find((i) => i.id === model.value) ??
            (await request("/admin/" + resource + "/" + model.value));
          if (active && row.id === model.value) selected.value = row;
        }
      } catch (e) {
        if (active) error.value = e.message;
      }
    }, 180);
    cleanup(() => {
      active = false;
      clearTimeout(timer);
    });
  },
  { immediate: true },
);
function choose(event) {
  const id = Number(event.target.value);
  selected.value = items.value.find((i) => i.id === id);
  if (selected.value) emit("choose", selected.value);
}
</script>
<template>
  <label>{{ $tr("Search") }}<input type="search" v-model="term" /></label>
  <label
    >{{ $tr(category ? "Category" : "Product") }}
    <select required v-model="model" @change="choose">
      <option disabled :value="null">—</option>
      <option v-if="model && !items.some((i) => i.id === model)" :value="model">
        #{{ model }} {{ selected?.name }}
      </option>
      <option v-for="item in items" :key="item.id" :value="item.id">
        #{{ item.id }} · {{ item.name }}
      </option>
    </select></label
  >
  <p role="alert" v-if="error">{{ error }}</p>
</template>
<style scoped>
select,
input {
  width: 100%;
  min-width: 0;
}
label {
  min-width: 0;
  grid-template-columns: minmax(0, 1fr);
}
</style>
