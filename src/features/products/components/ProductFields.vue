<script setup>
import SchemaFields from "../../../shared/components/SchemaFields.vue";
defineProps({
  fields: Array,
  record: Object,
  violations: Object,
  options: Array,
});
const form = defineModel({ type: Object, required: true });
</script>
<template>
  <SchemaFields
    v-model="form"
    :fields="fields"
    :record="record"
    :violations="violations"
    :readonly-fields="record.id != null ? ['stock'] : []"
  >
    <template #category="{ field }"
      ><select required v-model="form[field]">
        <option disabled value="">Choose a category</option>
        <option v-for="c in options" :key="c.id" :value="c.id">
          {{ c.name }}
        </option>
      </select>
    </template></SchemaFields
  >
</template>
