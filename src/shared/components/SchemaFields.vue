<script setup lang="ts">
import ZoneSelector from "../../features/delivery/components/ZoneSelector.vue";
import type { FieldProps, FormState } from "../../resources";
defineProps<FieldProps>();
const currencies = Intl.supportedValuesOf("currency");
const form = defineModel<FormState>({ required: true });
</script>
<template>
  <template v-for="[key, label, type] in fields" :key="key"
    ><label v-if="type === 'payments'"
      >{{ label
      }}<select multiple v-model="form[key]">
        <option
          v-for="p in record.availablePaymentMethods"
          :key="p.id"
          :value="p.id"
        >
          {{ p.name }}
        </option>
      </select></label
    ><label v-else-if="type === 'checkbox'" class="check"
      ><input type="checkbox" v-model="form[key]" />{{ label }}</label
    ><label v-else
      >{{ label }}
      <ZoneSelector
        v-if="type === 'zone' && key === 'deliveryZoneId'"
        :model-value="form.deliveryZoneId ?? null"
        @update:model-value="form.deliveryZoneId = $event" />
      <select v-else-if="type === 'currency'" v-model="form[key]" required>
        <option v-for="code in currencies" :key="code">{{ code }}</option>
      </select>
      <input
        v-else-if="type === 'optional'"
        v-model="form[key]"
        maxlength="255" />
      <textarea
        v-else-if="
          type === 'textarea' && (key === 'description' || key === 'body')
        "
        v-model="form[key]"
        required
        rows="5" />
      <slot
        v-else-if="type === 'category'"
        name="category"
        :field="key" /><select
        v-else-if="type === 'slug'"
        required
        v-model="form[key]"
      >
        <option
          v-for="slug in ['contact', 'faq', 'delivery', 'returns', 'privacy']"
          :key="slug"
        >
          {{ slug }}
        </option>
      </select>
      <input
        v-else-if="type === 'number'"
        type="number"
        required
        min="0"
        step="1"
        :readonly="readonlyFields?.includes(key)"
        v-model.number="form[key]" /><input
        v-else
        :type="type || 'text'"
        v-model="form[key]"
        required
        :pattern="key === 'currency' ? '[A-Z]{3}' : undefined" /></label
    ><small role="alert" v-if="violations[key]">{{
      violations[key]
    }}</small></template
  >
</template>
