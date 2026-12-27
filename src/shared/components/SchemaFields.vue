<script setup lang="ts">
import ZoneSelector from "../../features/delivery/components/ZoneSelector.vue";
import type { FieldProps, FormState } from "../../resources";
import { useId } from "vue";
const props = defineProps<FieldProps>();
const prefix = useId();
function describe(key: string) {
  return props.violations[key]
    ? { "aria-invalid": true, "aria-describedby": prefix + "-" + key }
    : {};
}
const currencies = Intl.supportedValuesOf("currency");
const form = defineModel<FormState>({ required: true });
</script>
<template>
  <template v-for="[key, label, type] in fields" :key="key"
    ><label v-if="type === 'payments'"
      >{{ $tr(label)
      }}<select v-bind="describe(key)" multiple v-model="form[key]">
        <option
          v-for="p in record.availablePaymentMethods"
          :key="p.id"
          :value="p.id"
        >
          {{ $tr(p.name) }}
        </option>
      </select></label
    ><label v-else-if="type === 'checkbox'" class="check"
      ><input v-bind="describe(key)" type="checkbox" v-model="form[key]" />{{
        $tr(label)
      }}</label
    ><label v-else
      >{{ $tr(label) }}
      <ZoneSelector
        v-bind="describe(key)"
        v-if="type === 'zone' && key === 'deliveryZoneId'"
        :model-value="form.deliveryZoneId ?? null"
        @update:model-value="form.deliveryZoneId = $event" />
      <select
        v-bind="describe(key)"
        v-else-if="type === 'currency'"
        v-model="form[key]"
        required
      >
        <option v-for="code in currencies" :key="code">{{ code }}</option>
      </select>
      <input
        v-bind="describe(key)"
        v-else-if="type === 'optional'"
        v-model="form[key]"
        maxlength="255" />
      <textarea
        v-bind="describe(key)"
        v-else-if="
          type === 'textarea' && (key === 'description' || key === 'body')
        "
        v-model="form[key]"
        required
        rows="5" />
      <slot
        v-else-if="type === 'category'"
        name="category"
        :field="key"
        :control="describe(key)" /><select
        v-bind="describe(key)"
        v-else-if="type === 'slug'"
        required
        v-model="form[key]"
      >
        <option
          v-for="slug in ['contact', 'faq', 'delivery', 'returns', 'privacy']"
          :key="slug"
          :value="slug"
        >
          {{ $tr(slug) }}
        </option>
      </select>
      <input
        v-bind="describe(key)"
        v-else-if="type === 'number'"
        type="number"
        required
        min="0"
        step="1"
        :readonly="readonlyFields?.includes(key)"
        v-model.number="form[key]" /><input
        v-bind="describe(key)"
        v-else
        :type="type || 'text'"
        v-model="form[key]"
        required
        :pattern="key === 'currency' ? '[A-Z]{3}' : undefined" /></label
    ><small :id="prefix + '-' + key" role="alert" v-if="violations[key]">{{
      $tr(violations[key])
    }}</small></template
  >
</template>
