import type { OrderDetail } from "../order.types";
import { onMounted, ref } from "vue";
import { getOrder } from "../api";
import { useRequestState } from "../../../shared/composables/useRequestState";
export function useOrderDetail(id: string | number) {
  const state = useRequestState();
  const record = ref<OrderDetail | null>(null),
    revision = ref(0);
  async function refresh() {
    record.value = await getOrder(id);
    revision.value++;
  }
  function reload() {
    return state.run(refresh);
  }
  onMounted(reload);
  return { ...state, record, revision, refresh, reload };
}
