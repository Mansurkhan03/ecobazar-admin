<script setup lang="ts">
import { ref, onMounted } from "vue";
import { useRecordNavigation } from "./shared/composables/useRecordNavigation";
import { requestError } from "./shared/requestError";
import {
  listCodes,
  getCode,
  saveCode,
  toggleCode,
} from "./features/promos/api";
import { createDraft, type Draft, type Promo } from "./features/promos/draft";
import PromoForm from "./features/promos/PromoForm.vue";
import PromoTable from "./features/promos/PromoTable.vue";
const { resource, id, creating } = defineProps<{
  resource: string;
  id?: string;
  creating?: boolean;
}>();
const { openRecord, backToList } = useRecordNavigation(resource);
const codes = ref<Promo[]>([]),
  draft = ref<Draft | null>(null),
  busy = ref(false),
  error = ref(""),
  errors = ref<Record<string, string>>({});
async function refresh(write?: () => Promise<unknown>) {
  if (busy.value) return;
  busy.value = true;
  error.value = "";
  errors.value = {};
  try {
    if (write) {
      await write();
      if (draft.value) {
        await backToList();
        return;
      }
    }
    if (id) draft.value = createDraft(await getCode(id));
    else codes.value = (await listCodes()).items;
  } catch (cause) {
    const failure = requestError(cause);
    error.value = failure.message;
    errors.value = failure.fields ?? {};
  } finally {
    busy.value = false;
  }
}
function save() {
  const current = draft.value;
  if (current) refresh(() => saveCode(current));
}
onMounted(() => {
  if (creating) draft.value = createDraft();
  else refresh();
});
</script>
<template>
  <section class="card">
    <p v-if="error" role="alert">{{ $tr(error) }}</p>
    <PromoForm
      v-if="draft"
      v-model="draft"
      :busy="busy"
      :errors="errors"
      @save="save"
      @cancel="backToList"
    />
    <template v-else-if="id">
      <p v-if="busy" role="status">{{ $tr("Loading…") }}</p>
      <button v-else @click="backToList">{{ $tr("Back to list") }}</button>
    </template>
    <template v-else>
      <div class="actions">
        <button :disabled="busy" @click="openRecord()">
          {{ $tr("New promo code") }}</button><button
          class="secondary"
          :disabled="busy"
          @click="refresh()"
        >
          {{ $tr("Refresh") }}
        </button>
      </div>
      <PromoTable
        :codes="codes"
        :busy="busy"
        @edit="openRecord"
        @toggle="(row) => refresh(() => toggleCode(row))"
      />
      <p v-if="!busy && !codes.length && !error">
        {{ $tr("No promo codes yet.") }}
      </p>
    </template>
  </section>
</template>
