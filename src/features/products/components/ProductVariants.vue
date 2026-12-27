<script setup lang="ts">
import type { VariantDraft, StockResult } from "../product.types";
import StockAdjustment from "./StockAdjustment.vue";
defineProps<{ unit?: string; violations: Record<string, string> }>();
const variants = defineModel<VariantDraft[]>({ required: true });
const emit = defineEmits<{
  add: [];
  stock: [variant: VariantDraft, result: StockResult];
}>();
</script>
<template>
  <section>
    <h3>{{ $tr("Variants") }}</h3>
    <p>
      {{
        $tr(
          "The default pack uses the price and stock above. Adjustments are saved immediately. Deactivate a saved pack to remove it from sale.",
        )
      }}
    </p>
    <section
      class="variant-fields"
      v-for="(v, index) in variants"
      :key="v.id ?? 'draft-' + index"
    >
      <strong>{{
        v.isDefault ? $tr("Default pack") : $tr("Pack") + " " + (index + 1)
      }}</strong>
      <label
        >{{ $tr("SKU")
        }}<input
          v-model="v.sku"
          :required="!!v.id || !v.isDefault"
          :placeholder="v.isDefault ? $tr('Auto-generated') : 'APPLE-500G'"
          maxlength="100"
      /></label>
      <label
        >{{ $tr("Label")
        }}<input
          v-model="v.label"
          :required="!!v.id || !v.isDefault"
          :placeholder="v.isDefault ? unit : '500 g'"
      /></label>
      <label v-if="!v.isDefault"
        >{{ $tr("Pack price (minor units)")
        }}<input type="number" required min="0" v-model.number="v.price"
      /></label>
      <label v-if="!v.isDefault"
        >{{ $tr("Pack stock")
        }}<input
          type="number"
          required
          min="0"
          v-model.number="v.stockQuantity"
          :readonly="!!v.id"
      /></label>
      <label
        >{{ $tr("Low-stock threshold")
        }}<input
          type="number"
          min="0"
          v-model.number="v.lowStockThreshold"
          placeholder="5"
      /></label>
      <label class="check"
        ><input type="checkbox" v-model="v.isActive" />{{
          $tr("Active")
        }}</label
      >
      <StockAdjustment
        v-if="v.id"
        :variant="v"
        @updated="emit('stock', v, $event)"
      />
      <button
        v-else-if="!v.isDefault"
        type="button"
        class="secondary"
        @click="variants.splice(index, 1)"
      >
        {{ $tr("Remove pack") }}
      </button>
    </section>
    <button type="button" class="secondary" @click="emit('add')">
      {{ $tr("Add variant") }}
    </button>
    <p role="alert" v-if="violations.sku || violations.label">
      {{ $tr(violations.sku || violations.label) }}
    </p>
  </section>
</template>
<style scoped>
.variant-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 155px), 1fr));
  align-items: center;
  gap: 0.8rem;
  background: #f3f8f4;
  padding: 1rem;
  border-radius: 12px;
  margin-bottom: 1rem;
}
.variant-fields strong {
  grid-column: 1/-1;
}
</style>
