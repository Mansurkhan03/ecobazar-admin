import { tr } from "../i18n";
import type { Ref } from "vue";
import { onMounted, onUnmounted } from "vue";
import { onBeforeRouteLeave, onBeforeRouteUpdate } from "vue-router";

export function useUnsavedChanges(
  dirty: Readonly<Ref<boolean>>,
  busy: Readonly<Ref<boolean>>,
) {
  function leave() {
    return (
      !busy.value &&
      (!dirty.value || window.confirm(tr("Discard your unsaved changes?")))
    );
  }
  function unload(e: BeforeUnloadEvent) {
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
