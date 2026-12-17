<script setup>
import { ref, onMounted } from "vue";
import { request, session, clear } from "./api";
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
  result = ref(null),
  busy = ref(false),
  error = ref(""),
  message = ref("");
const active = ref({}),
  limit = 25;
async function load(page = 1) {
  busy.value = true;
  error.value = "";
  message.value = "";
  try {
    const query = new URLSearchParams({ ...active.value, page, limit });
    const data = await request("/admin/" + resource + "?" + query);
    if (staff)
      for (const row of data.items)
        row.roles = row.roles.filter((key) => Object.hasOwn(roles, key));
    result.value = data;
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
function search() {
  active.value = { ...filters.value };
  load();
}
async function save(row) {
  if (
    !confirm(
      "Change access for " +
        row.email +
        " to " +
        (row.roles.map((r) => roles[r]).join(", ") || "customer only") +
        "?",
    )
  )
    return;
  busy.value = true;
  error.value = message.value = "";
  try {
    await request("/admin/staff/" + row.id + "/roles", "PATCH", {
      roles: row.roles,
    });
    if (row.id === session.user.id) {
      clear();
      return;
    }
    await load(result.value.page);
    if (!error.value) message.value = "Saved access for " + row.email;
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false;
  }
}
onMounted(() => load());
</script>
<template>
  <section class="card">
    <form v-if="audit || staff" @submit.prevent="search">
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
      <button :disabled="busy">Search</button
      ><button
        type="button"
        class="secondary"
        :disabled="busy"
        @click="
          filters = {};
          search();
        "
      >
        Reset
      </button>
    </form>
    <p v-if="staff">
      Search an existing account to grant its first role. Saving a role change
      signs that account out.
    </p>
    <p role="alert" v-if="error">{{ error }}</p>
    <p role="status" v-if="message">{{ message }}</p>
    <template v-if="result">
      <p v-if="!result.items.length">No matching records.</p>
      <div v-else class="scroll">
        <table>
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
                <td>
                  {{
                    new Date(row.createdAt * 1000)
                      .toISOString()
                      .replace("T", " ")
                      .slice(0, 19)
                  }}
                </td>
                <td>
                  {{ row.actor.email
                  }}<small>{{
                    row.actor.roles
                      .map((r) => roles[r])
                      .filter(Boolean)
                      .join(", ")
                  }}</small>
                </td>
                <td>
                  <span class="pill">{{ row.action }}</span>
                </td>
                <td>{{ row.entityType }} #{{ row.entityId }}</td>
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
                <td>#{{ row.id }} {{ row.name }}</td>
                <td>{{ row.email }}</td>
                <template v-if="staff"
                  ><td>
                    <div class="choices">
                      <label v-for="(label, key) in roles" :key="key">
                        <input
                          type="checkbox"
                          v-model="row.roles"
                          :value="key"
                          :disabled="
                            busy ||
                            (session.user.id === row.id && key === 'ROLE_ADMIN')
                          "
                        />{{ label }}</label
                      >
                    </div>
                  </td>
                  <td>
                    <button :disabled="busy" @click="save(row)">
                      Save roles
                    </button>
                  </td></template
                >
              </template>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="actions">
        <button
          :disabled="busy || result.page <= 1"
          @click="load(result.page - 1)"
        >
          Previous
        </button>
        Page {{ result.page }} · {{ result.total }} records
        <button
          :disabled="busy || result.page * limit >= result.total"
          @click="load(result.page + 1)"
        >
          Next
        </button>
      </div>
    </template>
  </section>
</template>
<style scoped>
form,
.choices {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 12px;
  margin-bottom: 18px;
}
form label {
  display: grid;
  gap: 5px;
  flex: 1 1 155px;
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
  white-space: nowrap;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  min-width: 190px;
}
</style>
