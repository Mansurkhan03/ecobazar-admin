<script setup lang="ts">
import { updateStore } from "../../features/settings/useStoreSettings";
import { request, itemPath } from "../../api";
import SchemaFields from "./SchemaFields.vue";
import EditorActions from "./EditorActions.vue";
import { useEditor } from "../composables/useEditor";
import type { Resource, EditorRecord } from "../../resources";
const { resource, record } = defineProps<{
  resource: Resource;
  record: EditorRecord;
}>();
const emit = defineEmits<{ close: []; saved: [] }>();
const { fields, form, busy, error, violations, save } = useEditor(
  resource,
  record,
  emit,
  (form) => form,
);
const single = resource === "settings";
function submit() {
  const path =
    record.id != null && !single
      ? itemPath(resource, record.id)
      : "/admin/" + resource;
  return save(async (body) => {
    const result = await request<
      Partial<{ storeName: string; currency: string }>
    >(path, single || record.id != null ? "PATCH" : "POST", body);
    if (single) {
      const { storeName, currency } = { ...body, ...result };
      if (typeof storeName === "string" && typeof currency === "string")
        updateStore({ storeName, currency });
    }
  });
}
</script>
<template>
  <form class="card editor" @submit.prevent="submit">
    <h2>
      {{
        $tr(
          resource === "settings"
            ? "Store details"
            : record.id != null
              ? "Edit record"
              : "New record",
        )
      }}
    </h2>
    <p v-if="resource === 'delivery'">
      {{
        $tr(
          "Changes apply to eligible checkout quotes. Existing orders retain their recorded fees.",
        )
      }}
    </p>
    <p v-if="resource === 'settings'">
      {{ $tr("Enabled methods appear at checkout when eligible.") }}
      <strong v-if="form.currency !== record.currency">{{
        $tr(
          "Changing currency hides incompatible products, delivery methods and promotions. Prices and previous orders are not converted. Disable incompatible payment methods before saving.",
        )
      }}</strong>
    </p>
    <fieldset :disabled="busy">
      <SchemaFields
        v-model="form"
        :fields="fields"
        :record="record"
        :violations="violations"
      />
      <section v-if="resource === 'content'">
        <h3>{{ $tr("Storefront preview") }}</h3>
        <strong>{{ form.title }}</strong>
        <p class="copy">{{ form.body }}</p>
      </section>
    </fieldset>
    <EditorActions
      :busy="busy"
      :single="single"
      :error="error"
      @close="emit('close')"
    />
  </form>
</template>
