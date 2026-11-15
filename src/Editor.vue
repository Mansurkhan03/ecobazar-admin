<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { onBeforeRouteLeave } from "vue-router";
import { schemas } from "./resources";
import { request, itemPath } from "./api";
const props = defineProps({ resource: String, record: Object }),
  emit = defineEmits(["close", "saved"]);
const fields = schemas[props.resource],
  form = ref(
    Object.fromEntries(
      fields.map(([key, , type]) => [
        key,
        props.record[key] ??
          (type === "checkbox"
            ? false
            : type === "payments"
              ? []
              : type === "number"
                ? 0
                : ""),
      ]),
    ),
  ),
  images = ref([...(props.record.images || [])]),
  options = ref([]),
  busy = ref(false),
  error = ref(""),
  violations = ref({});
const snapshot = () => JSON.stringify([form.value, images.value]),
  initial = snapshot(),
  dirty = computed(() => snapshot() !== initial);
function leave() {
  return (
    !busy.value &&
    (!dirty.value || window.confirm("Discard your unsaved changes?"))
  );
}
function unload(e) {
  if (dirty.value) {
    e.preventDefault();
    e.returnValue = "";
  }
}
onBeforeRouteLeave(leave);
onMounted(async () => {
  window.addEventListener("beforeunload", unload);
  if (props.resource === "products") {
    try {
      options.value = await request("/admin/category-options");
    } catch (e) {
      error.value = e.message;
    }
  }
});
onUnmounted(() => window.removeEventListener("beforeunload", unload));
async function upload(event) {
  const files = Array.from(event.target.files);
  event.target.value = "";
  busy.value = true;
  error.value = "";
  try {
    for (const file of files) {
      const body = new FormData();
      body.append("file", file);
      images.value.push(await request("/admin/media", "POST", body));
    }
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
function move(i, step) {
  const next = images.value.slice();
  [next[i], next[i + step]] = [next[i + step], next[i]];
  images.value = next;
}
async function save() {
  busy.value = true;
  error.value = "";
  violations.value = {};
  try {
    const single = props.resource === "settings",
      id = props.record.id,
      path = single
        ? "/admin/settings"
        : id != null
          ? itemPath(props.resource, id)
          : "/admin/" + props.resource;
    const body = { ...form.value };
    if (props.resource === "products")
      body.imageIds = images.value.map((i) => i.id);
    await request(path, single || id != null ? "PATCH" : "POST", body);
    emit("saved");
  } catch (e) {
    error.value = e.message;
    violations.value = e.fields || {};
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <form class="card editor" @submit.prevent="save">
    <h2>
      {{
        resource === "settings"
          ? "Store details"
          : record.id != null
            ? "Edit record"
            : "New record"
      }}
    </h2>
    <p v-if="resource === 'delivery'">
      Changes apply to eligible checkout quotes. Existing orders retain their
      recorded fees.
    </p>
    <p v-if="resource === 'settings'">
      Enabled methods appear at checkout when eligible.
    </p>
    <fieldset :disabled="busy">
      <template v-for="[key, label, type] in fields" :key="key"
        ><label v-if="type === 'payments'"
          >{{ label
          }}<select multiple v-model="form[key]">
            <option
              v-for="p in record.availablePaymentMethods"
              :key="p.id"
              :value="p.id"
            >
              {{ p.name }}
            </option>
          </select></label
        ><label v-else-if="type === 'checkbox'" class="check"
          ><input type="checkbox" v-model="form[key]" />{{ label }}</label
        ><label v-else
          >{{ label }}
          <textarea
            v-if="type === 'textarea'"
            v-model="form[key]"
            required
            rows="5" />
          <select v-else-if="type === 'category'" required v-model="form[key]">
            <option disabled value="">Choose a category</option>
            <option v-for="c in options" :key="c.id" :value="c.id">
              {{ c.name }}
            </option>
          </select>
          <select v-else-if="type === 'slug'" required v-model="form[key]">
            <option
              v-for="slug in [
                'contact',
                'faq',
                'delivery',
                'returns',
                'privacy',
              ]"
              :key="slug"
            >
              {{ slug }}
            </option>
          </select>
          <input
            v-else-if="type === 'number'"
            type="number"
            required
            min="0"
            step="1"
            v-model.number="form[key]" /><input
            v-else
            :type="type || 'text'"
            v-model="form[key]"
            required
            :pattern="key === 'currency' ? '[A-Z]{3}' : undefined" /></label
        ><small role="alert" v-if="violations[key]">{{
          violations[key]
        }}</small></template
      >
      <section v-if="resource === 'products'">
        <h3>Product images</h3>
        <ol class="media">
          <li v-for="(image, i) in images" :key="image.id">
            <img :src="image.url" :alt="'Product preview ' + (i + 1)" /><button
              type="button"
              :disabled="!i"
              @click="move(i, -1)"
            >
              Earlier</button
            ><button
              type="button"
              :disabled="i === images.length - 1"
              @click="move(i, 1)"
            >
              Later</button
            ><button type="button" @click="images.splice(i, 1)">Remove</button>
          </li>
        </ol>
        <label
          >Add images<input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            @change="upload"
        /></label>
        <p>
          Replace an image by adding its replacement, moving it into position
          and removing the original before saving.
        </p>
        <small role="alert">{{ violations.imageIds }}</small>
      </section>
      <section v-if="resource === 'content'">
        <h3>Storefront preview</h3>
        <strong>{{ form.title }}</strong>
        <p class="copy">{{ form.body }}</p>
      </section>
    </fieldset>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="actions">
      <button :disabled="busy">
        {{ busy ? "Working…" : "Save changes" }}</button><button
        v-if="resource !== 'settings'"
        type="button"
        class="secondary"
        :disabled="busy"
        @click="leave() && emit('close')"
      >
        Cancel
      </button>
    </div>
  </form>
</template>
