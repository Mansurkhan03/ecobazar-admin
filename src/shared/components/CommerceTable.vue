<script setup>
import { Package, Pencil, ArrowUpRight, Trash2 } from "@lucide/vue";
import { amount } from "../../api";
import UiTable from "../ui/UiTable.vue";
defineProps({ products: Boolean, rows: Array, busy: Boolean });
defineEmits(["open", "remove"]);
</script>
<template>
  <UiTable
    :label="$tr(products ? 'Products' : 'Orders')"
    class="commerce-table"
  >
    <template #head>
      <tr>
        <th>{{ $tr(products ? "Name" : "Order number") }}</th>
        <th v-if="!products">{{ $tr("Customer") }}</th>
        <th>{{ $tr("Status") }}</th>
        <th>{{ $tr(products ? "Stock" : "Payment") }}</th>
        <th>{{ $tr(products ? "Price" : "Total") }}</th>
        <th v-if="!products">{{ $tr("Date") }}</th>
        <th>{{ $tr("Actions") }}</th>
      </tr>
    </template>
    <tr v-for="row in rows" :key="row.id">
      <td>
        <div class="identity">
          <template v-if="products">
            <img
              v-if="row.images?.[0]?.url"
              loading="lazy"
              :src="row.images[0].url"
              alt=""
            />
            <span v-else class="thumbnail"><Package /></span>
            <strong>{{ row.name }}</strong>
          </template>
          <strong v-else>{{ row.number || row.reference || row.id }}</strong>
        </div>
      </td>
      <td v-if="!products" :data-label="$tr('Customer')">
        {{ row.customerName || row.customerEmail || "—" }}
      </td>
      <td :data-label="$tr('Status')">
        <span
          class="state"
          :data-state="
            products ? (row.published ? 'published' : 'draft') : row.status
          "
          >{{
            $tr(
              products
                ? row.published
                  ? "Published"
                  : "Draft"
                : row.status || "—",
            )
          }}</span
        >
      </td>
      <td v-if="products" :data-label="$tr('Stock')">
        <div v-if="row.variants?.length > 1" class="variants">
          <div v-for="v in row.variants" :key="v.id">
            {{ v.label }} · {{ $num(v.stockQuantity) }}
            <small v-if="!v.isActive">{{ $tr("Inactive") }}</small>
          </div>
        </div>
        <span v-else :class="{ 'no-stock': row.stock === 0 }"
          >{{ $num(row.stock ?? "—") }} {{ row.unit }}</span
        >
      </td>
      <td v-else :data-label="$tr('Payment')">
        <span class="state" :data-state="row.paymentStatus">{{
          $tr(row.paymentStatus || "—")
        }}</span>
      </td>
      <td class="money" :data-label="$tr(products ? 'Price' : 'Total')">
        {{
          row.currency && Number.isSafeInteger(products ? row.price : row.total)
            ? amount(products ? row.price : row.total, row.currency)
            : "—"
        }}
      </td>
      <td v-if="!products" :data-label="$tr('Date')">
        {{ row.placed ? $date(row.placed * 1000) : "—" }}
      </td>
      <td>
        <div class="row-tools">
          <button
            class="secondary"
            :disabled="busy"
            @click="$emit('open', row)"
          >
            <Pencil v-if="products" /><ArrowUpRight v-else />{{
              $tr(products ? "Edit" : "View")
            }}
          </button>
          <button
            v-if="products && row.canDelete"
            class="danger"
            :disabled="busy"
            @click="$emit('remove', row)"
          >
            <Trash2 />{{ $tr("Delete") }}
          </button>
        </div>
      </td>
    </tr>
  </UiTable>
</template>
