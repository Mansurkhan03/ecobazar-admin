<script setup>
import { computed, ref, nextTick } from "vue";
import {
  Images,
  Newspaper,
  MessageSquareQuote,
  LayoutDashboard,
  Package,
  Tags,
  Warehouse,
  LayoutGrid,
  ShoppingCart,
  Undo2,
  Star,
  MapPin,
  Truck,
  Files,
  Settings,
  Users,
  History,
  ShieldCheck,
  LogOut,
  Search,
  X,
} from "@lucide/vue";
import { tr } from "../i18n";
import { store } from "../../features/settings/useStoreSettings";
const props = defineProps({ sections: Object, busy: Boolean });
const emit = defineEmits(["navigate", "logout"]);
const groups = [
  ["Dashboard", { dashboard: LayoutDashboard }],
  [
    "Sales",
    {
      orders: ShoppingCart,
      returns: Undo2,
      customers: Users,
      reviews: Star,
      "promo-codes": Tags,
    },
  ],
  [
    "Catalog",
    { products: Package, inventory: Warehouse, categories: LayoutGrid },
  ],
  [
    "Store",
    {
      delivery: Truck,
      "delivery-zones": MapPin,
      content: Files,
      homepage: LayoutDashboard,
      news: Newspaper,
      testimonials: MessageSquareQuote,
      media: Images,
      settings: Settings,
      staff: ShieldCheck,
      "audit-logs": History,
    },
  ],
];
const query = ref(""),
  dialog = ref(),
  field = ref();
const links = computed(() =>
  groups
    .map(([label, icons]) => ({
      label,
      items: Object.entries(icons).filter(([key]) => props.sections[key]),
    }))
    .filter((group) => group.items.length),
);
const results = computed(() =>
  links.value
    .flatMap((group) => group.items)
    .filter(([key]) =>
      tr(props.sections[key])
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()),
    ),
);
async function search() {
  query.value = "";
  dialog.value.showModal();
  await nextTick();
  field.value.focus();
}
defineExpose({ search });
</script>
<template>
  <aside id="navigation">
    <RouterLink class="brand" to="/" @click="emit('navigate')"
      ><img src="/leaf.svg" alt="" />{{ store.storeName }}</RouterLink
    >
    <nav>
      <div v-for="group in links" :key="group.label">
        <div class="group-label">{{ $tr(group.label) }}</div>
        <RouterLink
          v-for="[key, icon] in group.items"
          :key="key"
          :to="{ name: key }"
          :class="{ 'router-link-active': key === $route.meta.resource }"
          @click="emit('navigate')"
          ><component :is="icon" aria-hidden="true" />{{
            $tr(sections[key])
          }}</RouterLink
        >
      </div>
    </nav>
    <button @click="emit('logout')" :disabled="busy">
      <LogOut aria-hidden="true" />{{ $tr("Sign out") }}
    </button>
  </aside>
  <dialog ref="dialog" class="quick-search" :aria-label="$tr('Find a page')">
    <div>
      <Search /><input
        ref="field"
        type="search"
        v-model="query"
        :placeholder="$tr('Find a page')"
        :aria-label="$tr('Find a page')"
      /><button :aria-label="$tr('Close')" @click="dialog.close()">
        <X />
      </button>
    </div>
    <RouterLink
      v-for="[key, icon] in results"
      :key="key"
      :to="{ name: key }"
      @click="
        dialog.close();
        emit('navigate');
      "
      ><component :is="icon" />{{ $tr(sections[key]) }}</RouterLink
    >
    <p v-if="!results.length">{{ $tr("No results") }}</p>
  </dialog>
</template>
