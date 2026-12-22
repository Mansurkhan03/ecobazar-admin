<script setup>
import { request, itemPath } from "../../api";
import SchemaFields from "./SchemaFields.vue";
import EditorActions from "./EditorActions.vue";
import { useEditor } from "../composables/useEditor";
const { resource, record } = defineProps({ resource: String, record: Object });
const emit = defineEmits(["close", "saved"]);
const { fields, form, busy, error, violations, save } = useEditor(
  resource,
  record,
  emit,
);
const single = resource === "settings";
function submit() {
  const path =
    record.id != null && !single
      ? itemPath(resource, record.id)
      : "/admin/" + resource;
  return save((body) =>
    request(path, single || record.id != null ? "PATCH" : "POST", body),
  );
}
</script>
<template>
  <form class="card editor" @submit.prevent="submit">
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
      <SchemaFields
        v-model="form"
        :fields="fields"
        :record="record"
        :violations="violations"
      />
      <section v-if="resource === 'content'">
        <h3>Storefront preview</h3>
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
