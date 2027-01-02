<script setup>
import CatalogChoice from "./CatalogChoice.vue";
import { useRoute } from "vue-router";
import MediaUploader from "../../shared/media/MediaUploader.vue";
import { uploadImage } from "../../shared/media/api";
import { ref, computed, onMounted } from "vue";
import { request } from "../../api";
import { listCodes } from "../promos/api";
import { formatMoney, tr } from "../../shared/i18n";
const endpoint = "/admin/homepage";
const kinds = {
  slide: "Main slider",
  banner: "Side banners",
  category: "Popular Categories",
  featured: "Featured Products",
  deal: "Hot Deals",
  seasonal: "Seasonal banner",
  gallery: "Gallery",
  hero: "Main discount",
  side: "Side discount",
  season: "Seasonal discount",
  campaign: "Campaign",
  news: "News",
  testimonial: "Testimonial",
};
const section =
  { news: "news", testimonials: "testimonial" }[useRoute().name] || "";
const lang = ref("en"),
  mobile = ref(false),
  mobileOpen = ref(false);
const storefront = ref("");
function previewImage(row) {
  if (row.media) return row.media.url;
  if (row.image?.startsWith("https://")) return row.image;
  if (storefront.value && /^\/(home|shopery)\//.test(row.image))
    return storefront.value + row.image;
  return "";
}
const rows = ref([]),
  codes = ref([]),
  busy = ref(false),
  error = ref(""),
  draft = ref(),
  filter = ref(section),
  editor = ref();
const visible = computed(() =>
  rows.value.filter((row) => !filter.value || filter.value === row.kind),
);
const discount = computed(() =>
  ["hero", "side", "season", "deal"].includes(draft.value?.kind),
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
    storefront.value = data.storefrontUrl || "";
    rows.value = data.items;
    codes.value = promos.items;
  });
}
onMounted(load);
function edit(row) {
  error.value = "";
  draft.value = row
    ? JSON.parse(JSON.stringify(row))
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
  draft.value.translations = {
    en: {},
    uz: {},
    ru: {},
    ...draft.value.translations,
  };
  lang.value = "en";
  mobile.value = false;
  mobileOpen.value = false;
  editor.value.showModal();
}
const copy = computed(() =>
  lang.value === "en" ? draft.value : draft.value?.translations[lang.value],
);
function datetime(time) {
  return time == null ? "" : new Date(time * 1000).toISOString().slice(0, 16);
}
function choose(item) {
  draft.value.title = item.name;
  draft.value.target =
    draft.value.kind === "category"
      ? "/shop?categoryId=" + item.id
      : "/product/" + item.id;
}
function upload([file], field = "media") {
  run(async () => {
    draft.value[field] = await uploadImage(file);
    if (field === "media") draft.value.image = "";
  });
}
function save() {
  run(async () => {
    const { id, media, mobileMedia, ...data } = draft.value;
    data.mobileImageId = mobileMedia?.id ?? null;
    if (lang.value !== "en" && !data.title) {
      lang.value = "en";
      throw Error(tr("English title required"));
    }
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
    filter.value = section;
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
      <select v-if="!section" v-model="filter" :aria-label="$tr('Section')">
        <option value="">{{ $tr("All sections") }}</option>
        <option v-for="(label, key) in kinds" :key="key" :value="key">
          {{ $tr(label) }}
        </option>
      </select>
      <RouterLink v-if="!section" to="/categories">{{
        $tr("Categories")
      }}</RouterLink>
      <RouterLink v-if="!section" to="/media">{{
        $tr("Media library")
      }}</RouterLink>
      <RouterLink v-if="!section" to="/promo-codes">{{
        $tr("Promo codes")
      }}</RouterLink>
      <button :disabled="busy" @click="edit()">{{ $tr("New entry") }}</button>
    </div>
    <p v-if="error && !draft" role="alert">
      {{ error }} <button @click="load">{{ $tr("Retry") }}</button>
    </p>
    <div v-for="row in visible" :key="row.id" class="entry">
      <img
        v-if="previewImage(row)"
        class="thumb"
        :src="previewImage(row)"
        loading="lazy"
        referrerpolicy="no-referrer"
        :srcset="row.media?.sources?.webp"
        sizes="68px"
        alt=""
      />
      <div>
        <small>{{ row.position }} · {{ $tr(kinds[row.kind]) }}</small>
        <h3>{{ row.title }}</h3>
        <small v-if="row.startsAt || row.endsAt"
          >{{ datetime(row.startsAt) }} – {{ datetime(row.endsAt) }} UTC</small
        >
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
              :disabled="!!draft.id || !!section"
              @change="
                draft.promoId = null;
                draft.productId = null;
                draft.categoryId = null;
                draft.published = false;
              "
            >
              <option v-for="(label, key) in kinds" :key="key" :value="key">
                {{ $tr(label) }}
              </option>
            </select></label
          >
          <CatalogChoice
            v-if="draft.kind === 'category'"
            category
            v-model="draft.categoryId"
            @choose="choose"
          />
          <CatalogChoice
            v-else-if="['featured', 'deal'].includes(draft.kind)"
            v-model="draft.productId"
            @choose="choose"
          />
          <div class="actions">
            <button
              type="button"
              v-for="l in ['en', 'uz', 'ru']"
              :key="l"
              :aria-pressed="lang === l"
              :class="{ secondary: lang !== l }"
              @click="lang = l"
            >
              {{ l.toUpperCase() }}
            </button>
          </div>
          <label
            >{{
              $tr(
                draft.kind === "testimonial"
                  ? "Customer name"
                  : discount && lang === "en"
                    ? "Internal label"
                    : "Title",
              )
            }}<input
              :required="lang === 'en'"
              maxlength="255"
              v-model.trim="copy.title"
              :placeholder="lang === 'en' ? undefined : draft.title"
          /></label>
          <template v-if="discount">
            <label v-if="lang === 'en'"
              >{{ $tr("Title")
              }}<input
                v-model.trim="draft.translations.en.title"
                maxlength="255"
            /></label>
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
              $tr("Only active promo codes appear in the store.")
            }}</small>
          </template>

          <label
            >{{ $tr("Text")
            }}<textarea
              rows="4"
              v-model.trim="copy.body"
              :placeholder="lang === 'en' ? undefined : draft.body"
              :required="lang === 'en' && draft.kind === 'testimonial'"
              :maxlength="draft.kind === 'news' ? 10000 : 500"
            />
          </label>
          <label v-if="draft.kind !== 'testimonial'"
            >{{ $tr("Button text")
            }}<input v-model.trim="copy.buttonText" maxlength="100"
          /></label>
          <strong>{{ $tr("Desktop image") }}</strong>
          <MediaUploader
            :image="draft.media"
            :legacy="previewImage(draft) || draft.image"
            :disabled="busy"
            @upload="upload"
            @select="
              draft.media = $event;
              draft.image = '';
            "
            @remove="
              draft.media = null;
              draft.image = '';
            "
          />
          <details @toggle="mobileOpen = $event.target.open">
            <summary>{{ $tr("Mobile image") }}</summary>
            <MediaUploader
              v-if="mobileOpen"
              :image="draft.mobileMedia"
              :disabled="busy"
              @upload="upload($event, 'mobileMedia')"
              @select="draft.mobileMedia = $event"
              @remove="draft.mobileMedia = null"
            />
          </details>
          <label v-for="key in ['startsAt', 'endsAt']" :key="key"
            >{{ $tr(key === "startsAt" ? "Starts (UTC)" : "Ends (UTC)") }}
            <input
              type="datetime-local"
              :value="datetime(draft[key])"
              @input="
                draft[key] = $event.target.value
                  ? Date.parse($event.target.value + 'Z') / 1000
                  : null
              "
          /></label>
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
          <details class="preview-panel">
            <summary>{{ $tr("Preview") }}</summary>
            <label class="publish"
              ><input type="checkbox" v-model="mobile" />{{
                $tr("Mobile image")
              }}</label
            >
            <article :class="{ mobile }">
              <img
                v-if="(mobile && draft.mobileMedia) || previewImage(draft)"
                :src="(mobile && draft.mobileMedia?.url) || previewImage(draft)"
                referrerpolicy="no-referrer"
                alt=""
              />
              <h3>
                {{
                  discount && lang === "en"
                    ? draft.translations.en.title ||
                      codes.find((c) => c.id === draft.promoId)?.code
                    : copy.title || draft.title
                }}
              </h3>
              <p>{{ copy.body || draft.body }}</p>
              <p v-if="discount">
                {{ codes.find((c) => c.id === draft.promoId)?.code }}
              </p>
              <strong v-if="draft.kind !== 'testimonial'">{{
                copy.buttonText || draft.buttonText || $tr("Shop now")
              }}</strong>
              <small>{{ draft.target }}</small>
            </article>
          </details>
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
summary {
  cursor: pointer;
  color: var(--accent);
  font-weight: 600;
}
.thumb {
  width: 68px;
  height: 52px;
  object-fit: cover;
  border-radius: 8px;
}
.preview-panel article {
  padding: 14px;
  background: var(--hover);
  border-radius: 12px;
  margin: 10px auto;
  overflow-wrap: anywhere;
}
.preview-panel img {
  width: 100%;
  aspect-ratio: 2;
  object-fit: cover;
  border-radius: 8px;
}
.preview-panel small {
  display: block;
}
.preview-panel .mobile {
  max-width: 260px;
}
.preview-panel .mobile img {
  aspect-ratio: 1;
}
dialog {
  width: min(620px, 94vw);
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
