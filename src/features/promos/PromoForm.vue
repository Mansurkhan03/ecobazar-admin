<script setup lang="ts">
import { store } from "../settings/useStoreSettings";
import { dates, limits, type Draft } from "./draft";
import FormField from "../../shared/ui/FormField.vue";
import UiButton from "../../shared/ui/UiButton.vue";
import UiInput from "../../shared/ui/UiInput.vue";
defineProps<{ busy: boolean; errors: Record<string, string> }>();
defineEmits<{ save: []; cancel: [] }>();
const draft = defineModel<Draft>({ required: true });
</script>
<template>
  <form @submit.prevent="$emit('save')">
    <h2>{{ $tr(draft.id ? "Edit promo code" : "Create promo code") }}</h2>
    <p>
      {{ $tr("Enter amounts in minor units of") }}
      {{ draft.currency || store.currency
      }}{{ $tr(". Leave optional fields empty for no restriction.") }}
    </p>
    <fieldset :disabled="busy">
      <FormField :label="$tr('Code')" :error="errors.code" v-slot="{ control }"
        ><UiInput
          v-bind="control"
          v-model.trim="draft.code"
          required
          maxlength="64"
      /></FormField>
      <FormField
        :label="$tr('Discount type')"
        :error="errors.discountType"
        v-slot="{ control }"
      >
        <select v-bind="control" v-model="draft.discountType">
          <option value="percentage">{{ $tr("Percentage") }}</option>
          <option value="fixed_amount">
            {{ $tr("Fixed amount ·") }} {{ draft.currency || store.currency }}
          </option>
        </select></FormField
      >
      <FormField
        :label="
          draft.discountType === 'percentage'
            ? 'Value (%)'
            : 'Value (minor units)'
        "
        :error="errors.discountValue"
        v-slot="{ control }"
      >
        <input
          v-bind="control"
          v-model.number="draft.discountValue"
          type="number"
          min="1"
          :max="draft.discountType === 'percentage' ? 100 : undefined"
          required
      /></FormField>
      <FormField
        v-if="draft.discountType === 'percentage'"
        :label="$tr('Maximum discount (minor units)')"
        :error="errors.maxDiscountAmount"
        v-slot="{ control }"
        ><input
          v-bind="control"
          v-model.number="draft.maxDiscountAmount"
          type="number"
          min="1"
      /></FormField>
      <FormField
        v-for="(label, key) in limits"
        :key="key"
        :label="label"
        :error="errors[key]"
        v-slot="{ control }"
        ><input
          v-bind="control"
          v-model.number="draft[key]"
          type="number"
          :min="key === 'minCartTotal' ? 0 : 1"
      /></FormField>
      <FormField
        v-for="(label, key) in dates"
        :key="key"
        :label="label + ' (UTC)'"
        :error="errors[key]"
        v-slot="{ control }"
        ><input
          v-bind="control"
          type="datetime-local"
          step="1"
          v-model="draft[key]"
          :min="key === 'expiresAt' ? draft.startsAt : undefined"
      /></FormField>
      <label
        ><input type="checkbox" v-model="draft.isActive" />
        {{ $tr("Active") }}</label
      >
    </fieldset>
    <div class="actions">
      <UiButton type="submit" :loading="busy">{{
        $tr("Save promo code")
      }}</UiButton><button
        type="button"
        class="secondary"
        :disabled="busy"
        @click="$emit('cancel')"
      >
        {{ $tr("Cancel") }}
      </button>
    </div>
  </form>
</template>
<style scoped>
fieldset {
  min-width: 0;
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  border: none;
  margin: 20px 0;
  padding: 0;
}
label {
  min-width: 0;
  grid-template-columns: minmax(0, 1fr);
  display: grid;
  gap: 6px;
  align-content: end;
}
label:has(input[type="checkbox"]) {
  display: flex;
  align-items: center;
}
</style>
