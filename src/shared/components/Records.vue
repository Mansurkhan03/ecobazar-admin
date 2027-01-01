<script setup>
import CommerceTable from "./CommerceTable.vue";
import { Search, Plus } from "@lucide/vue";
import { defineAsyncComponent } from "vue";
const CatalogTransfer = defineAsyncComponent(
  () => import("../../features/products/CatalogTransfer.vue"),
);
const AlertSettings = defineAsyncComponent(
  () => import("../../features/settings/AlertSettings.vue"),
);
import { tr } from "../i18n";
import { defaultCurrency } from "../../features/settings/useStoreSettings";
import { usePagination } from "../composables/usePagination";
import PageControls from "./PageControls.vue";
import { ref, onMounted, inject } from "vue";
import { useRecordNavigation } from "../composables/useRecordNavigation";
import { request, itemPath } from "../../api";
import { schemas, filters } from "../../resources";
import SchemaEditor from "./SchemaEditor.vue";
import { useRequestState } from "../composables/useRequestState";
const { busy, error, notice, run } = useRequestState();
const { resource, id, creating, heading, detailTarget, detailKey } =
  defineProps({
    resource: String,
    id: String,
    creating: Boolean,
    heading: { type: String, default: "Name" },
    detailTarget: String,
    detailKey: { type: String, default: "id" },
  });
const { openRecord, backToList } = useRecordNavigation(resource);
const announce = inject("announceRecordChange");
const isList = !creating && !id && resource !== "settings";
const record = ref(null),
  q = ref(""),
  status = ref(""),
  key = ref(0);
const commerce = ["products", "orders"].includes(resource);
const collection = "/admin/" + resource,
  states = filters[resource];
const { result, loadPage, restoreList, reloadAfterDelete } = usePagination(
  collection,
  () => ({ q: q.value, status: status.value }),
  20,
);
async function fetchDetail() {
  if (creating && resource === "delivery") {
    record.value = { currency: await defaultCurrency(), deliveryZoneId: null };
    return;
  }
  record.value = await request(id ? itemPath(resource, id) : collection);
  key.value++;
}
function reload() {
  return run(isList ? () => loadPage() : fetchDetail);
}
function changePage(page, limit) {
  return run(() => loadPage(page, limit));
}
function label(r) {
  return r.name || r.title || r.number || r.reference || r.productName || r.id;
}
function saved() {
  if (resource === "settings") {
    run(async () => {
      await fetchDetail();
      notice.value = "Changes saved.";
    });
    return;
  }
  announce("Changes saved.");
  backToList();
}
function search() {
  changePage(1);
}
async function remove(r) {
  if (!confirm(tr("Delete") + " " + label(r) + "?")) return;
  await run(async () => {
    await request(itemPath(resource, r.id), "DELETE");
    if (!isList) {
      announce("Record deleted.");
      backToList();
      return;
    }
    notice.value = "Record deleted.";
    await reloadAfterDelete();
  });
}
async function moderate(value) {
  const r = record.value;
  if (!confirm(tr("Confirm") + " " + tr(value) + "?")) return;
  await run(async () => {
    const path = itemPath(resource, r.id);
    try {
      await request(path + "/moderation", "POST", { decision: value });
    } catch (e) {
      if (e.status === 409) {
        record.value = await request(path);
        throw Error(
          "This record changed. Review the latest status before continuing.",
        );
      }
      throw e;
    }
    notice.value = "Status updated.";
    record.value = await request(path);
  });
}
function stateOf(r) {
  if (resource === "delivery-zones") return r.isActive ? "Active" : "Inactive";
  if (r.status) return r.status;
  if ("published" in r) return r.published ? "Published" : "Draft";
  if ("visible" in r) return r.visible ? "Visible" : "Hidden";
  return r.enabled ? "Enabled" : "Disabled";
}
if (isList)
  restoreList(busy, ["search", "q", "status"], (query, page, limit) => {
    q.value = query.search || query.q || "";
    status.value = states?.includes(query.status) ? query.status : "";
    changePage(page, limit);
  });
onMounted(() => {
  if (creating && resource === "delivery") reload();
  else if (creating) record.value = {};
  else if (!isList) reload();
});
</script>
<template>
  <CatalogTransfer
    v-if="isList && resource === 'products'"
    :filters="result?.filters"
    @saved="reload"
  />
  <AlertSettings v-if="resource === 'settings'" />
  <p role="status" v-if="notice">{{ $tr(notice) }}</p>
  <p role="alert" v-if="error">
    {{ $tr(error) }}
    <button
      class="secondary"
      @click="reload"
      v-if="!record || record.id != null"
    >
      {{ $tr("Reload") }}
    </button>
  </p>
  <p v-if="busy" role="status">{{ $tr("Loading…") }}</p>
  <button v-if="error && id && !record" class="secondary" @click="backToList">
    {{ $tr("Back to list") }}
  </button>
  <SchemaEditor
    v-if="record && schemas[resource]"
    :key="key"
    :resource="resource"
    :record="record"
    @saved="saved"
    @close="backToList"
  />
  <section v-else-if="record" class="card">
    <button class="secondary" @click="backToList">
      {{ $tr("Back to list") }}
    </button>
    <h2>{{ label(record) }}</h2>
    <p class="pill">{{ $tr(record.status) }}</p>
    <p>{{ record.author }} · {{ record.rating }} / 5</p>
    <blockquote>{{ record.comment }}</blockquote>
    <div class="actions">
      <button
        v-for="d in record.allowedDecisions"
        :key="d"
        :disabled="busy"
        @click="moderate(d)"
      >
        {{ $tr(d) }}</button><button
        v-if="record.canDelete"
        class="danger"
        :disabled="busy"
        @click="remove(record)"
      >
        {{ $tr("Delete review") }}
      </button>
    </div>
  </section>
  <section v-else-if="isList" :class="{ 'card data-list': commerce }">
    <form class="toolbar" @submit.prevent="search">
      <label
        >{{ $tr("Search")
        }}<input
          v-model="q"
          type="search"
          :placeholder="$tr('Search records')" /></label
      ><label v-if="states"
        >{{ $tr("Status")
        }}<select v-model="status">
          <option value="">{{ $tr("All statuses") }}</option>
          <option v-for="s in states" :key="s" :value="s">{{ $tr(s) }}</option>
        </select></label
      ><button :disabled="busy">
        <Search v-if="commerce" />{{ $tr("Search") }}</button
      ><button
        v-if="schemas[resource]"
        :class="commerce ? 'create' : 'secondary'"
        type="button"
        :disabled="busy"
        @click="openRecord()"
      >
        <Plus v-if="commerce" />{{ $tr("Create new") }}
      </button>
    </form>
    <CommerceTable
      v-if="commerce && !busy && !error && result?.items.length"
      :products="resource === 'products'"
      :rows="result.items"
      :busy="busy"
      @open="openRecord($event[detailKey], detailTarget)"
      @remove="remove"
    />
    <div
      class="card tablewrap"
      v-else-if="!commerce && !busy && !error && result?.items.length"
    >
      <table>
        <thead>
          <tr>
            <th>{{ $tr(heading) }}</th>
            <th>{{ $tr("Status") }}</th>

            <th v-if="resource === 'reviews'">{{ $tr("Rating") }}</th>
            <th>{{ $tr("Actions") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in result.items" :key="r.id">
            <td>
              <img
                v-if="resource === 'categories' && r.image"
                :src="r.image.url"
                :srcset="r.image.sources?.webp"
                sizes="48px"
                width="48"
                height="48"
                style="
                  object-fit: contain;
                  vertical-align: middle;
                  margin-right: 10px;
                  background: white;
                  border-radius: 6px;
                "
                loading="lazy"
                alt=""
              />
              {{ label(r)
              }}<small v-if="resource === 'delivery-zones'">
                · {{ r.code }}</small
              >
              <slot name="suffix" :row="r" />
            </td>
            <td>
              <span class="pill">{{ $tr(stateOf(r)) }}</span>
            </td>
            <td v-if="resource === 'reviews'">{{ r.rating }} / 5</td>
            <td>
              <button
                class="secondary"
                :disabled="busy"
                @click="openRecord(r[detailKey], detailTarget)"
              >
                {{ $tr(schemas[resource] ? "Edit" : "View") }}
              </button>
              <button
                v-if="r.canDelete && schemas[resource]"
                class="danger"
                :disabled="busy"
                @click="remove(r)"
              >
                {{ $tr("Delete") }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <PageControls
      v-if="result && !busy && !error"
      :result="result"
      @change="changePage"
    />
  </section>
</template>
