import { ref } from "vue";
export function useRequestState() {
  const busy = ref(false),
    error = ref(""),
    notice = ref("");
  async function run(fn) {
    if (busy.value) return;
    busy.value = true;
    error.value = notice.value = "";
    try {
      await fn();
    } catch (e) {
      error.value = e.message;
    } finally {
      busy.value = false;
    }
  }
  return { busy, error, notice, run };
}
