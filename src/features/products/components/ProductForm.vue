<script setup lang="ts">
import ProductFields from "./ProductFields.vue";
import ProductMedia from "./ProductMedia.vue";
import ProductVariants from "./ProductVariants.vue";
import EditorActions from "../../../shared/components/EditorActions.vue";
import { useProductForm } from "../composables/useProductForm";
import type { ProductRecord } from "../product.types";
const { record } = defineProps<{ record: ProductRecord }>();
const emit = defineEmits<{ saved: []; close: [] }>();
const {
  fields,
  form,
  options,
  busy,
  error,
  violations,
  variants,
  images,
  addVariant,
  updateStock,
  move,
  uploadFiles,
  submit,
} = useProductForm(record, emit);
</script>
<template>
  <form class="card editor" @submit.prevent="submit">
    <h2>{{ $tr(record.id != null ? "Edit record" : "New record") }}</h2>
    <fieldset :disabled="busy">
      <ProductFields
        v-model="form"
        :record="record"
        :fields="fields"
        :violations="violations"
        :options="options"
      />
      <ProductVariants
        v-model="variants"
        :unit="form.unit"
        :violations="violations"
        @add="addVariant"
        @stock="updateStock"
      />
      <ProductMedia
        v-model="images"
        :violations="violations"
        @move="move"
        @upload="uploadFiles"
      />
    </fieldset>
    <EditorActions :error="error" :busy="busy" @close="emit('close')" />
  </form>
</template>
