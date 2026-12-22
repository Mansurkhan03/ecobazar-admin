import { ref, onMounted } from "vue";
import { request } from "../../../api";
export function useDeliveryZones() {
  const zones = ref([]),
    error = ref(""),
    busy = ref(false);
  async function load() {
    busy.value = true;
    error.value = "";
    try {
      const result = await request("/delivery-zones");
      zones.value = result;
    } catch (e) {
      error.value = e.message;
    } finally {
      busy.value = false;
    }
  }
  onMounted(load);
  return { zones, error, busy, load };
}
