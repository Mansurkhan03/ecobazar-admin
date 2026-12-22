<script setup>
import { usePagination } from "./pagination";
import PageControls from "./PageControls.vue";
import { computed, reactive, ref } from "vue";
import { useUnsavedChanges } from "./useUnsavedChanges";
import { request, session, clear, visible } from "./api";
const { resource } = defineProps({ resource: String });
const audit = resource === "audit-logs",
  staff = resource === "staff";
const roles = {
  ROLE_CATALOG_MANAGER: "Catalog",
  ROLE_ORDER_MANAGER: "Orders",
  ROLE_FINANCE_MANAGER: "Finance",
  ROLE_ADMIN: "Super-admin",
};
const filters = ref({}),
  busy = ref(false),
  error = ref(""),
  message = ref("");
const drafts = reactive(new Map());
const saving = ref(false);
const saveError = ref("");
const pending = computed(() => busy.value || saving.value);
if (staff)
  useUnsavedChanges(
    computed(() => drafts.size > 0),
    saving,
  );

function selectedRoles(row) {
  return drafts.get(row.id) ?? row.roles;
}
function setDraft(row, selected) {
  if (
    selected.length === row.roles.length &&
    selected.every((role) => row.roles.includes(role))
  ) {
    drafts.delete(row.id);
  } else {
    drafts.set(row.id, selected);
  }
}
function toggleRole(row, role, checked) {
  const selected = selectedRoles(row);
  setDraft(
    row,
    checked ? [...selected, role] : selected.filter((key) => key !== role),
  );
  saveError.value = message.value = "";
}

const { result, loadPage, restoreList } = usePagination(
  "/admin/" + resource,
  () => filters.value,
  25,
);
async function load(page = 1, limit) {
  if (pending.value) return;
  busy.value = true;
  error.value = saveError.value = message.value = "";
  try {
    await loadPage(page, limit);
    if (staff && result.value)
      for (const row of result.value.items) {
        row.roles = row.roles.filter((key) => Object.hasOwn(roles, key));
        if (drafts.has(row.id)) setDraft(row, drafts.get(row.id));
      }
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
async function save(row) {
  const selected = drafts.get(row.id);
  if (pending.value || !selected) return;
  const access =
    selected.map((key) => roles[key]).join(", ") || "customer only";
  const ownAccount = row.id === session.user.id;
  const warning = ownAccount
    ? " You will be signed out and any other unsaved changes will be discarded."
    : "";
  if (
    !confirm("Change access for " + row.email + " to " + access + "?" + warning)
  )
    return;
  saving.value = true;
  saveError.value = message.value = "";
  try {
    await request("/admin/staff/" + row.id + "/roles", "PATCH", {
      roles: selected,
    });
    row.roles = selected;
    drafts.delete(row.id);
    if (ownAccount) {
      clear();
      return;
    }
    message.value = "Saved access for " + row.email;
  } catch (e) {
    saveError.value = e.message;
  } finally {
    saving.value = false;
  }
}
const filterKeys = audit
  ? ["actor", "action", "entityType", "entityId", "from", "to"]
  : staff
    ? ["email"]
    : [];
restoreList(pending, filterKeys, (values, page, limit) => {
  filters.value = values;
  load(page, limit);
});
const destinations = {
  product: "products",
  category: "categories",
  order: "orders",
  delivery: "delivery",
  page: "content",
  review: "reviews",
  promo_code: "promo-codes",
};
function auditTarget(row) {
  if (row.entityType === "store_settings" && visible("settings"))
    return { name: "settings" };
  let target = destinations[row.entityType];
  let id = row.entityId;
  if (row.entityType === "refund" || row.entityType === "variant") {
    const variant = row.entityType === "variant";
    target = variant ? "products" : "orders";
    const key = variant ? "productId" : "purchase";
    id = row.changes.after[key] ?? row.changes.before[key];
  }
  if (target && visible(target) && /^\d+$/.test(id))
    return { name: target + "-detail", params: { id } };
}
</script>
<template>
  <section class="card directory">
    <form
      v-if="audit || staff"
      :class="{ 'audit-filters': audit }"
      @submit.prevent="load()"
    >
      <template v-if="audit">
        <label
          v-for="(label, key) in {
            actor: 'Actor email or ID',
            action: 'Action',
            entityType: 'Entity type',
            entityId: 'Entity ID',
            from: 'From (UTC)',
            to: 'To (UTC)',
          }"
          :key="key"
          >{{ label
          }}<input
            v-model.trim="filters[key]"
            :type="['from', 'to'].includes(key) ? 'date' : 'text'"
        /></label>
      </template>
      <label v-else
        >Find account by exact email<input
          type="email"
          v-model.trim="filters.email"
      /></label>
      <button :disabled="pending">Search</button
      ><button
        type="button"
        class="secondary"
        :disabled="pending"
        @click="
          filters = {};
          load();
        "
      >
        Reset
      </button>
    </form>
    <p v-if="staff">
      Search an existing account to grant its first role. Saving a role change
      signs that account out.
    </p>
    <p role="alert" v-if="error">
      {{ error }}
      <button class="secondary" :disabled="pending" @click="load()">
        Reload
      </button>
    </p>
    <p role="alert" v-if="saveError">{{ saveError }}</p>
    <p role="status" v-if="message">{{ message }}</p>
    <p v-if="busy" role="status">Loading…</p>
    <template v-else-if="result && !error">
      <div v-if="result.items.length" class="scroll">
        <table :class="{ audit }">
          <thead>
            <tr v-if="audit">
              <th>Time (UTC)</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Entity</th>
              <th>Changes</th>
            </tr>
            <tr v-else>
              <th>Account</th>
              <th>Email</th>
              <th v-if="staff">Roles</th>
              <th v-if="staff">Access</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in result.items" :key="row.id">
              <template v-if="audit">
                <td data-label="Time (UTC)">
                  {{
                    new Date(row.createdAt * 1000)
                      .toISOString()
                      .replace("T", " ")
                      .slice(0, 19)
                  }}
                </td>
                <td data-label="Actor">
                  {{ row.actor.email
                  }}<small>{{
                    row.actor.roles
                      .map((r) => roles[r])
                      .filter(Boolean)
                      .join(", ")
                  }}</small>
                </td>
                <td data-label="Action">
                  <span class="pill">{{ row.action }}</span>
                </td>
                <td data-label="Entity">
                  <RouterLink v-if="auditTarget(row)" :to="auditTarget(row)"
                    >{{ row.entityType }} #{{ row.entityId }}</RouterLink
                  >
                  <template v-else
                    >{{ row.entityType }} #{{ row.entityId }}</template
                  >
                </td>
                <td>
                  <details>
                    <summary>Before → After</summary>
                    <div v-for="(value, key) in row.changes.after" :key="key">
                      <strong>{{ key }}</strong>
                      <pre
                        >{{ JSON.stringify(row.changes.before[key]) }} → {{
                          JSON.stringify(value)
                        }}</pre>
                    </div>
                  </details>
                </td>
              </template>
              <template v-else>
                <td data-label="Account">#{{ row.id }} {{ row.name }}</td>
                <td data-label="Email">{{ row.email }}</td>
                <template v-if="staff"
                  ><td data-label="Roles">
                    <div class="choices">
                      <label v-for="(label, key) in roles" :key="key">
                        <input
                          type="checkbox"
                          :checked="selectedRoles(row).includes(key)"
                          @change="toggleRole(row, key, $event.target.checked)"
                          :disabled="
                            pending ||
                            (session.user.id === row.id && key === 'ROLE_ADMIN')
                          "
                        />{{ label }}</label
                      >
                    </div>
                  </td>
                  <td>
                    <button
                      :disabled="pending || !drafts.has(row.id)"
                      @click="save(row)"
                    >
                      Save roles
                    </button>
                  </td></template
                >
              </template>
            </tr>
          </tbody>
        </table>
      </div>
      <fieldset :disabled="saving">
        <PageControls :result="result" @change="load" />
      </fieldset>
    </template>
  </section>
</template>
<style scoped>
.directory {
  container-type: inline-size;
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}
.scroll {
  max-width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
.audit {
  table-layout: fixed;
}
.audit th:first-child,
.audit th:nth-child(4) {
  width: 14%;
}
td {
  vertical-align: top;
}
.pill {
  max-width: 100%;
}
form,
.choices {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 12px;
  margin-bottom: 18px;
}
.audit-filters {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
@container (min-width: 720px) {
  .audit-filters {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
form label {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 5px;
  flex: 1 1 155px;
  min-width: 0;
}
form input {
  width: 100%;
  min-width: 0;
}
.choices label {
  display: flex;
  align-items: center;
  gap: 5px;
}
small {
  display: block;
}
summary {
  cursor: pointer;
  color: #126535;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-width: 100%;
  overflow-x: auto;
  word-break: break-word;
}
@container (max-width: 680px) {
  table,
  tbody,
  tr,
  td {
    display: block;
  }
  thead {
    position: absolute;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
    overflow: hidden;
  }
  tr {
    padding: 12px 0;
    border-top: 1px solid #dce5da;
  }
  td {
    padding: 5px 0;
    border: 0;
  }
  td[data-label]::before {
    content: attr(data-label);
    display: block;
    font-size: 13px;
    color: #617167;
  }
  .choices {
    margin-bottom: 0;
  }
  summary {
    padding: 11px 0;
    font-weight: 600;
  }
}
@container (max-width: 480px) {
  form label {
    flex-basis: 100%;
    grid-column: 1 / -1;
  }
  form button {
    flex: 1;
  }
}
</style>
