import { onMounted, onUnmounted } from "vue";
import { onBeforeRouteLeave, onBeforeRouteUpdate } from "vue-router";

export function useUnsavedChanges(dirty, busy) {
  function leave() {
    return (
      !busy.value &&
      (!dirty.value || window.confirm("Discard your unsaved changes?"))
    );
  }
  function unload(e) {
    if (dirty.value) {
      e.preventDefault();
      e.returnValue = "";
    }
  }
  onBeforeRouteLeave(leave);
  onBeforeRouteUpdate((to, from) => to.path === from.path || leave());
  onMounted(() => window.addEventListener("beforeunload", unload));
  onUnmounted(() => window.removeEventListener("beforeunload", unload));
}
