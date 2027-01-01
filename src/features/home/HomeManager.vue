<script setup>
import MediaUploader from "../../shared/media/MediaUploader.vue";
import { uploadImage } from "../../shared/media/api";
import { ref, computed, onMounted } from "vue";
import { request } from "../../api";
import { listCodes } from "../promos/api";
import { formatMoney, tr } from "../../shared/i18n";
const endpoint = "/admin/homepage";
const kinds = {
  hero: "Main discount",
  side: "Side discount",
  season: "Seasonal discount",
  campaign: "Campaign",
  news: "News",
  testimonial: "Testimonial",
};
const rows = ref([]),
  codes = ref([]),
  busy = ref(false),
  error = ref(""),
  draft = ref(),
  filter = ref(""),
  editor = ref();
const visible = computed(() =>
  rows.value.filter((row) => !filter.value || filter.value === row.kind),
);
const discount = computed(() =>
  ["hero", "side", "season"].includes(draft.value?.kind),
);
const codeName = (c) =>
  c.code +
  " · " +
  (c.discountType === "percentage"
    ? c.discountValue + "%"
    : formatMoney(c.discountValue, c.currency)) +
  (c.isActive ? "" : " · " + tr("Inactive"));
async function run(action) {
  if (busy.value) return;
  error.value = "";
  busy.value = true;
  try {
    await action();
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
function load() {
  return run(async () => {
    const [data, promos] = await Promise.all([request(endpoint), listCodes()]);
    rows.value = data.items;
    codes.value = promos.items;
  });
}
onMounted(load);
function edit(row) {
  error.value = "";
  draft.value = row
    ? { ...row }
    : {
        kind: filter.value || "news",
        title: "",
        body: "",
        target: "/shop",
        rating: 5,
        image: "",
        published: false,
        position: 10,
        promoId: null,
      };
  editor.value.showModal();
}
function upload([file]) {
  run(async () => {
    draft.value.media = await uploadImage(file);
    draft.value.image = "";
  });
}
function save() {
  run(async () => {
    const { id, media, ...data } = draft.value;
    data.imageId = media?.id ?? null;
    if (media) data.image = "";
    const saved = await request(
      id ? endpoint + "/" + id : endpoint,
      id ? "PUT" : "POST",
      data,
    );
    rows.value = [...rows.value.filter((row) => row.id !== id), saved].sort(
      (a, b) => a.position - b.position || a.id - b.id,
    );
    filter.value = "";
    editor.value.close();
  });
}
function remove(row) {
  if (!window.confirm(tr("Delete this entry?") + " " + row.title)) return;
  run(async () => {
    await request(endpoint + "/" + row.id, "DELETE");
    rows.value = rows.value.filter((item) => item.id !== row.id);
  });
}
</script>
<template>
  <section class="home-admin">
    <div class="toolbar">
      <select v-model="filter" :aria-label="$tr('Section')">
        <option value="">{{ $tr("All sections") }}</option>
        <option v-for="(label, key) in kinds" :key="key" :value="key">
          {{ $tr(label) }}
        </option>
      </select>
      <RouterLink to="/promo-codes">{{ $tr("Promo codes") }}</RouterLink>
      <button :disabled="busy" @click="edit()">{{ $tr("New entry") }}</button>
    </div>
    <p v-if="error && !draft" role="alert">
      {{ error }} <button @click="load">{{ $tr("Retry") }}</button>
    </p>
    <div v-for="row in visible" :key="row.id" class="entry">
      <div>
        <small>{{ row.position }} · {{ $tr(kinds[row.kind]) }}</small>
        <h3>{{ row.title }}</h3>
        <span v-if="row.promoId">{{
          codes.find((c) => c.id === row.promoId)?.code
        }}</span>
      </div>
      <span :class="{ live: row.published }">{{
        $tr(row.published ? "Published" : "Draft")
      }}</span>
      <div class="actions">
        <button class="secondary" :disabled="busy" @click="edit(row)">
          {{ $tr("Edit") }}
        </button>
        <button class="danger" :disabled="busy" @click="remove(row)">
          {{ $tr("Delete") }}
        </button>
      </div>
    </div>
    <dialog
      ref="editor"
      @cancel="busy && $event.preventDefault()"
      @close="
        draft = null;
        error = '';
      "
      aria-labelledby="home-title"
    >
      <form v-if="draft" @submit.prevent="save">
        <h2 id="home-title">
          {{ $tr(draft.id ? "Edit record" : "New entry") }}
        </h2>
        <fieldset :disabled="busy">
          <label
            >{{ $tr("Section")
            }}<select
              v-model="draft.kind"
              :disabled="!!draft.id"
              @change="
                draft.promoId = null;
                draft.published = false;
              "
            >
              <option v-for="(label, key) in kinds" :key="key" :value="key">
                {{ $tr(label) }}
              </option>
            </select></label
          >
          <label
            >{{
              $tr(
                draft.kind === "testimonial"
                  ? "Customer name"
                  : discount
                    ? "Internal label"
                    : "Title",
              )
            }}<input required maxlength="255" v-model.trim="draft.title"
          /></label>
          <template v-if="discount">
            <label
              >{{ $tr("Promo code")
              }}<select v-model="draft.promoId" :required="draft.published">
                <option :value="null">—</option>
                <option v-for="code in codes" :key="code.id" :value="code.id">
                  {{ codeName(code) }}
                </option>
              </select></label
            >
            <small>{{
              $tr(
                "Only the first eligible code in display order appears in each slot.",
              )
            }}</small>
          </template>
          <template v-else>
            <label
              >{{ $tr("Text")
              }}<textarea
                rows="4"
                v-model.trim="draft.body"
                :required="draft.kind === 'testimonial'"
                :maxlength="draft.kind === 'news' ? 10000 : 500"
              />
            </label>
          </template>
          <MediaUploader
            :image="draft.media"
            :legacy="draft.image"
            :disabled="busy"
            @upload="upload"
            @remove="
              draft.media = null;
              draft.image = '';
            "
          />
          <label v-if="draft.kind === 'testimonial'"
            >{{ $tr("Rating")
            }}<input
              type="number"
              min="1"
              max="5"
              v-model.number="draft.rating"
              required
          /></label>
          <label v-else
            >{{ $tr("Store link")
            }}<input
              v-model.trim="draft.target"
              required
              placeholder="/shop"
              maxlength="512"
          /></label>
          <label
            >{{ $tr("Display order")
            }}<input
              type="number"
              min="0"
              max="1000000000"
              v-model.number="draft.position"
              required
          /></label>
          <label class="publish"
            ><input type="checkbox" v-model="draft.published" />{{
              $tr("Published")
            }}</label
          >
        </fieldset>
        <p v-if="error" role="alert">{{ error }}</p>
        <div class="actions">
          <button
            type="button"
            class="secondary"
            :disabled="busy"
            @click="editor.close()"
          >
            {{ $tr("Cancel") }}
          </button>
          <button :disabled="busy">{{ $tr("Save changes") }}</button>
        </div>
      </form>
    </dialog>
  </section>
</template>
<style scoped>
.home-admin {
  display: grid;
  gap: 12px;
  min-width: 0;
}
.toolbar,
.entry,
.actions,
.publish {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.toolbar select,
.entry > div:first-child {
  margin-right: auto;
}
.entry,
dialog {
  border: 1px solid var(--border-soft);
  background: var(--surface);
  color: var(--text);
  border-radius: 14px;
  padding: 18px;
  overflow-wrap: anywhere;
}
h3 {
  margin: 4px 0;
  font-size: 16px;
}
small {
  color: var(--muted);
}
.live,
.toolbar a {
  color: var(--accent);
}
dialog {
  width: min(510px, 94vw);
  max-height: 90dvh;
}
dialog::backdrop {
  background: #10182280;
}
fieldset {
  display: grid;
  gap: 12px;
  min-width: 0;
  margin-bottom: 18px;
}
label:not(.publish) {
  display: grid;
  gap: 5px;
  min-width: 0;
}
input,
textarea,
select {
  min-width: 0;
  background: var(--field, var(--surface));
}
.actions {
  justify-content: flex-end;
}
</style>
