import { useRoute, useRouter } from "vue-router";

export function useRecordNavigation(resource: string) {
  const router = useRouter();
  const route = useRoute();
  const path = route.path;
  function openRecord(id?: string | number | null, target = resource) {
    return router.push(
      id == null
        ? { name: target + "-new" }
        : { name: target + "-detail", params: { id } },
    );
  }
  function backToList() {
    if (route.path !== path) return;
    const previous = router.options.history.state.back;
    if (
      typeof previous === "string" &&
      [resource, "audit-logs", "inventory", "returns"].includes(
        String(router.resolve(previous).name),
      )
    ) {
      router.back();
    } else {
      return router.replace({ name: resource, query: route.query });
    }
  }
  return { openRecord, backToList };
}
