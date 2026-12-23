import { requestError } from "../requestError";
import { ref } from "vue";
export function useRequestState() {
  const busy = ref(false),
    error = ref(""),
    notice = ref("");
  async function run(fn: () => Promise<unknown>) {
    if (busy.value) return;
    busy.value = true;
    error.value = notice.value = "";
    try {
      await fn();
    } catch (e) {
      error.value = requestError(e).message;
    } finally {
      busy.value = false;
    }
  }
  return { busy, error, notice, run };
}
