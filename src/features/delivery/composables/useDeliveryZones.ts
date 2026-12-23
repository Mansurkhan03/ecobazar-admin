import { ref, onMounted } from "vue";
import { request } from "../../../api";
import { requestError } from "../../../shared/requestError";
interface Zone {
  id: number;
  name: string;
  code: string;
}
export function useDeliveryZones() {
  const zones = ref<Zone[]>([]),
    error = ref(""),
    busy = ref(false);
  async function load() {
    busy.value = true;
    error.value = "";
    try {
      const result = await request<Zone[]>("/delivery-zones");
      zones.value = result;
    } catch (e) {
      error.value = requestError(e).message;
    } finally {
      busy.value = false;
    }
  }
  onMounted(load);
  return { zones, error, busy, load };
}
