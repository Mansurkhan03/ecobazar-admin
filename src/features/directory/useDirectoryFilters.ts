import { ref, type Ref } from "vue";
import { usePagination } from "../../shared/composables/usePagination";
export function useDirectoryFilters<T>(
  resource: string,
  pending: Readonly<Ref<boolean>>,
  load: (page: number, limit: number) => void,
) {
  const filters = ref<Record<string, string>>({});
  const { result, loadPage, restoreList } = usePagination<T>(
    "/admin/" + resource,
    () => filters.value,
    25,
  );
  const keys =
    resource === "audit-logs"
      ? ["actor", "action", "entityType", "entityId", "from", "to"]
      : resource === "staff"
        ? ["email"]
        : [];
  function start() {
    restoreList(pending, keys, (values, page, limit) => {
      filters.value = values;
      load(page, limit);
    });
  }
  return { filters, result, loadPage, start };
}
