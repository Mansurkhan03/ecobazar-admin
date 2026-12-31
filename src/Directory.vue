<script setup lang="ts">
import type { DirectoryRow } from "./features/directory/directory.types";
import { requestError } from "./shared/requestError";
import { ref, computed } from "vue";
import PageControls from "./shared/components/PageControls.vue";
import StaffTable from "./features/directory/StaffTable.vue";
import CustomersTable from "./features/directory/CustomersTable.vue";
import AuditTable from "./features/directory/AuditTable.vue";
import { useRoleDrafts } from "./features/directory/useRoleDrafts";
import { useDirectoryFilters } from "./features/directory/useDirectoryFilters";
const { resource } = defineProps<{
  resource: "audit-logs" | "staff" | "customers";
}>();
const audit = resource === "audit-logs",
  staff = resource === "staff";
const busy = ref(false),
  error = ref("");
const { drafts, saving, message, saveError, save, toggleRole, reconcile } =
  useRoleDrafts(staff, busy);
const pending = computed(() => busy.value || saving.value);
const { filters, result, loadPage, start } = useDirectoryFilters<DirectoryRow>(
  resource,
  pending,
  load,
);
const rows = computed(() => result.value?.items ?? []);
const accounts = computed(() => rows.value.filter((row) => "email" in row));
const members = computed(() => accounts.value.filter((row) => "roles" in row));
const entries = computed(() => rows.value.filter((row) => "actor" in row));
async function load(page = 1, limit?: number) {
  if (pending.value) return;
  busy.value = true;
  error.value = saveError.value = message.value = "";
  try {
    await loadPage(page, limit);
    if (staff && result.value) reconcile(members.value);
  } catch (e) {
    error.value = requestError(e).message;
  } finally {
    busy.value = false;
  }
}
start();
</script>
<template>
  <section
    class="card directory"
    :class="{ 'data-list': resource === 'customers' }"
  >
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
          >{{ $tr(label)
          }}<input
            v-model.trim="filters[key]"
            :type="['from', 'to'].includes(key) ? 'date' : 'text'"
        /></label>
      </template>
      <label v-else
        >{{ $tr("Find account by exact email")
        }}<input type="email" v-model.trim="filters.email"
      /></label>
      <button :disabled="pending">{{ $tr("Search") }}</button><button
        type="button"
        class="secondary"
        :disabled="pending"
        @click="
          filters = {};
          load();
        "
      >
        {{ $tr("Reset") }}
      </button>
    </form>
    <p v-if="staff">
      {{
        $tr(
          "Search an existing account to grant its first role. Saving a role change signs that account out.",
        )
      }}
    </p>
    <p role="alert" v-if="error">
      {{ $tr(error) }}
      <button class="secondary" :disabled="pending" @click="load()">
        {{ $tr("Reload") }}
      </button>
    </p>
    <p role="alert" v-if="saveError">{{ $tr(saveError) }}</p>
    <p role="status" v-if="message">{{ $tr(message) }}</p>
    <p v-if="busy" role="status">{{ $tr("Loading…") }}</p>
    <template v-else-if="result && !error">
      <template v-if="result.items.length">
        <AuditTable v-if="audit" :rows="entries" />
        <StaffTable
          v-else-if="staff"
          :rows="members"
          :drafts="drafts"
          :pending="pending"
          @toggle="toggleRole"
          @save="save"
        />
        <CustomersTable v-else :rows="accounts" />
      </template>
      <fieldset :disabled="saving">
        <PageControls :result="result" @change="load" />
      </fieldset>
    </template>
  </section>
</template>
<style src="./features/directory/directory.css"></style>
