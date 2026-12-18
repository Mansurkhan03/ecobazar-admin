import { ref, onScopeDispose, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { request } from "./api";

export function usePagination(path, filters, defaultLimit, extra = {}) {
  const result = ref(null);
  const route = useRoute();
  const router = useRouter();
  const listPath = route.path;
  let appliedFilters;
  let activePath;
  onScopeDispose(() => {
    activePath = undefined;
  });

  function restoreList(busy, keys, restore) {
    watch(
      [() => route.fullPath, busy],
      ([url, pending]) => {
        if (pending || route.path !== listPath || url === activePath) return;
        activePath = url;
        appliedFilters = undefined;
        const { page, limit } = route.query;
        const values = Object.fromEntries(
          keys
            .filter((key) => typeof route.query[key] === "string")
            .map((key) => [key, route.query[key]]),
        );
        restore(
          values,
          Number(page) || 1,
          [20, 25, 50, 100].includes(Number(limit))
            ? Number(limit)
            : defaultLimit,
        );
      },
      { immediate: true },
    );
  }

  async function remember(query) {
    if (route.fullPath !== activePath) return;
    const target = { path: listPath, query };
    activePath = router.resolve(target).fullPath;
    if (activePath !== route.fullPath) await router.replace(target);
  }

  async function loadPage(
    page = result.value?.page ?? 1,
    limit = result.value?.limit ?? defaultLimit,
  ) {
    const values = { ...filters() };
    const query = new URLSearchParams(values);
    const criteria = query.toString();
    if (
      (appliedFilters !== undefined &&
        (criteria !== appliedFilters || limit !== result.value?.limit)) ||
      !Number.isSafeInteger(page) ||
      page < 1
    )
      page = 1;

    for (let attempt = 0; attempt < 2; attempt++) {
      query.set("page", page);
      query.set("limit", limit);
      const data = await request(path + "?" + query);
      if (route.fullPath !== activePath) return;
      const { items, total } = data;
      limit = data.limit ?? data.perPage ?? limit;
      if (
        !Array.isArray(items) ||
        !Number.isSafeInteger(total) ||
        total < 0 ||
        !Number.isSafeInteger(limit) ||
        limit < 1
      )
        throw Error("Invalid pagination response. Please retry.");

      const totalPages = Math.max(1, Math.ceil(total / limit));
      const current = data.page ?? page;
      if (
        total === 0 ||
        (items.length && current >= 1 && current <= totalPages)
      ) {
        result.value = {
          items,
          total,
          page: total === 0 ? 1 : current,
          limit,
          totalPages,
        };
        appliedFilters = criteria;
        const params = Object.fromEntries(
          Object.entries(values).filter(([, value]) => value),
        );
        if (params.q) {
          params.search = params.q;
          delete params.q;
        }
        if (result.value.page > 1) params.page = result.value.page;
        if (limit !== defaultLimit) params.limit = limit;
        await remember({ ...extra, ...params });
        return;
      }
      if (page === 1) break;
      page = totalPages;
    }
    throw Error(
      "Records exist but this page could not be loaded. Please retry.",
    );
  }

  return { result, loadPage, restoreList, remember };
}
