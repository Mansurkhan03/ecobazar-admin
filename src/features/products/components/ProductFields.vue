<script setup lang="ts">
import SchemaFields from "../../../shared/components/SchemaFields.vue";
import type { FieldProps, FormState } from "../../../resources";
import type { CategoryOption } from "../product.types";
defineProps<FieldProps & { options: CategoryOption[] }>();
const form = defineModel<FormState>({ required: true });
</script>
<template>
  <SchemaFields
    v-model="form"
    :fields="fields"
    :record="record"
    :violations="violations"
    :readonly-fields="record.id != null ? ['stock'] : []"
  >
    <template #category="{ control }"
      ><select v-bind="control" required v-model="form.categoryId">
        <option disabled value="">{{ $tr("Choose a category") }}</option>
        <option v-for="c in options" :key="c.id" :value="c.id">
          {{ c.name }}
        </option>
      </select>
    </template></SchemaFields
  >
</template>
