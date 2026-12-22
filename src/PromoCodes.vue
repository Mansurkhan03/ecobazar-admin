<script setup>
import { store } from "./features/settings/useStoreSettings";
import { ref, onMounted } from "vue";
import { request, amount, itemPath } from "./api";
import { useRecordNavigation } from "./shared/composables/useRecordNavigation";
const { resource, id, creating } = defineProps({
  resource: String,
  id: String,
  creating: Boolean,
});
const { openRecord, backToList } = useRecordNavigation(resource);
const endpoint = "/admin/promo-codes",
  codes = ref([]),
  draft = ref(null),
  busy = ref(false),
  error = ref("");
const dates = { startsAt: "Starts", expiresAt: "Expires" };
const limits = {
  minCartTotal: "Minimum subtotal (minor units)",
  usageLimit: "Global limit",
  perCustomerLimit: "Per customer",
};
function edit(row = { discountType: "percentage", isActive: true }) {
  error.value = "";
  draft.value = { ...row };
  for (const key in dates)
    draft.value[key] =
      row[key] == null
        ? ""
        : new Date(row[key] * 1000).toISOString().slice(0, 19);
}
async function refresh(write) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  try {
    if (write) {
      await write();
      if (draft.value) return backToList();
    }
    if (id) edit(await request(itemPath(resource, id)));
    else codes.value = (await request(endpoint)).items;
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
function save() {
  const { id, code, discountType, discountValue, maxDiscountAmount, isActive } =
    draft.value;
  const payload = {
    code,
    discountType,
    discountValue,
    isActive,
    maxDiscountAmount:
      discountType === "percentage" ? maxDiscountAmount || null : null,
  };
  for (const key in dates)
    payload[key] = draft.value[key]
      ? Date.parse(draft.value[key] + "Z") / 1000
      : null;
  for (const key in limits)
    payload[key] = draft.value[key] === "" ? null : (draft.value[key] ?? null);
  refresh(() =>
    request(
      id ? endpoint + "/" + id : endpoint,
      id ? "PATCH" : "POST",
      payload,
    ),
  );
}
onMounted(() => (creating ? edit() : refresh()));
</script>
<template>
  <section class="card">
    <p v-if="error" role="alert">{{ error }}</p>
    <form v-if="draft" @submit.prevent="save">
      <h2>{{ draft.id ? "Edit promo code" : "Create promo code" }}</h2>
      <p>
        Enter amounts in minor units of {{ draft.currency || store.currency }}.
        Leave optional fields empty for no restriction.
      </p>
      <fieldset :disabled="busy">
        <label
          >Code<input v-model.trim="draft.code" required maxlength="64"
        /></label>
        <label
          >Discount type<select v-model="draft.discountType">
            <option value="percentage">Percentage</option>
            <option value="fixed_amount">
              Fixed amount · {{ draft.currency || store.currency }}
            </option>
          </select></label
        >
        <label
          >Value ({{
            draft.discountType === "percentage" ? "%" : "minor units"
          }})<input
            v-model.number="draft.discountValue"
            type="number"
            min="1"
            :max="draft.discountType === 'percentage' ? 100 : undefined"
            required
        /></label>
        <label v-if="draft.discountType === 'percentage'"
          >Maximum discount (minor units)<input
            v-model.number="draft.maxDiscountAmount"
            type="number"
            min="1"
        /></label>
        <label v-for="(label, key) in limits" :key="key"
          >{{ label
          }}<input
            v-model.number="draft[key]"
            type="number"
            :min="key === 'minCartTotal' ? 0 : 1"
        /></label>
        <label v-for="(label, key) in dates" :key="key"
          >{{ label }} (UTC)<input
            type="datetime-local"
            step="1"
            v-model="draft[key]"
            :min="key === 'expiresAt' ? draft.startsAt : undefined"
        /></label>
        <label><input type="checkbox" v-model="draft.isActive" /> Active</label>
      </fieldset>
      <div class="actions">
        <button :disabled="busy">Save promo code</button
        ><button
          type="button"
          class="secondary"
          :disabled="busy"
          @click="backToList"
        >
          Cancel
        </button>
      </div>
    </form>
    <template v-else-if="id">
      <p v-if="busy" role="status">Loading…</p>
      <button v-else @click="backToList">Back to list</button>
    </template>
    <template v-else>
      <div class="actions">
        <button :disabled="busy" @click="openRecord()">New promo code</button
        ><button class="secondary" :disabled="busy" @click="refresh()">
          Refresh
        </button>
      </div>
      <div
        class="tablewrap"
        tabindex="0"
        role="region"
        aria-label="Promo codes"
      >
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Discount</th>
              <th>Used / limit</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in codes" :key="row.id">
              <td>{{ row.code }}</td>
              <td>
                {{
                  row.discountType === "percentage"
                    ? row.discountValue + "%"
                    : row.currency || store.currency
                      ? amount(
                          row.discountValue,
                          row.currency || store.currency,
                        )
                      : "—"
                }}
              </td>
              <td>{{ row.usedCount }} / {{ row.usageLimit ?? "∞" }}</td>
              <td>
                {{
                  row.currency &&
                  store.currency &&
                  row.currency !== store.currency
                    ? "Currency mismatch"
                    : row.isActive
                      ? "Active"
                      : "Inactive"
                }}
              </td>
              <td>
                <div class="actions">
                  <button :disabled="busy" @click="openRecord(row.id)">
                    Edit
                  </button>
                  <button
                    :disabled="busy"
                    class="secondary"
                    @click="
                      refresh(() =>
                        row.isActive
                          ? request(endpoint + '/' + row.id, 'DELETE')
                          : request(endpoint + '/' + row.id, 'PATCH', {
                              isActive: true,
                            }),
                      )
                    "
                  >
                    {{ row.isActive ? "Deactivate" : "Activate" }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!busy && !codes.length && !error">No promo codes yet.</p>
    </template>
  </section>
</template>
<style scoped>
td:first-child {
  min-width: 9rem;
  overflow-wrap: anywhere;
  word-break: break-word;
}
td .actions {
  margin: 0;
  min-width: 8rem;
}
td button {
  max-width: 100%;
  overflow-wrap: anywhere;
  word-break: break-word;
}
fieldset {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  border: none;
  margin: 20px 0;
  padding: 0;
}
label {
  display: grid;
  gap: 6px;
  align-content: end;
}
label:has(input[type="checkbox"]) {
  display: flex;
  align-items: center;
}
</style>
