import type { Ref } from "vue";
import type { LocationQueryRaw } from "vue-router";
import type { PaginatedResponse } from "../api/types";
type Filters = Record<string, string>;
export interface Page<T> extends PaginatedResponse<T> {
  page: number;
  limit: number;
  totalPages: number;
  filters: Filters;
}
type PageResponse<T> = PaginatedResponse<T> & {
  page?: number;
  limit?: number;
  perPage?: number;
};
import { ref, onScopeDispose, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { request } from "../../api";

function lastPage(total: number, limit: number) {
  return Math.max(1, Math.ceil(total / limit));
}

export function usePagination<T>(
  path: string,
  filters: () => Filters,
  defaultLimit: number,
  extra: LocationQueryRaw = {},
) {
  const result = ref<Page<T> | null>(null);
  const route = useRoute();
  const router = useRouter();
  const listPath = route.path;
  let activePath: string | undefined;
  onScopeDispose(() => {
    activePath = undefined;
  });

  function restoreList(
    busy: Readonly<Ref<boolean>>,
    keys: string[],
    restore: (values: Filters, page: number, limit: number) => void,
  ) {
    watch(
      [() => route.fullPath, busy],
      ([url, pending]) => {
        if (pending || route.path !== listPath || url === activePath) return;
        activePath = url;
        result.value = null;
        const { page, limit } = route.query;
        const values: Filters = {};
        for (const key of keys) {
          const value = route.query[key];
          if (typeof value === "string") values[key] = value;
        }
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

  async function remember(query: LocationQueryRaw) {
    if (route.fullPath !== activePath) return;
    const target = { path: listPath, query };
    activePath = router.resolve(target).fullPath;
    if (activePath !== route.fullPath) await router.replace(target);
  }

  function rememberPage(page: number, limit: number, values: Filters) {
    const params: LocationQueryRaw = Object.fromEntries(
      Object.entries(values).filter(([, value]) => value),
    );
    if (params.q) {
      params.search = params.q;
      delete params.q;
    }
    if (page > 1) params.page = page;
    if (limit !== defaultLimit) params.limit = limit;
    return remember({ ...extra, ...params });
  }

  async function reloadAfterDelete() {
    if (!result.value) return;
    const { page, limit, total, filters: values } = result.value;
    const target = Math.min(page, lastPage(total - 1, limit));
    if (target !== page) await rememberPage(target, limit, values);
    await loadPage(target, limit, values);
  }

  async function loadPage(
    page = Number(route.query.page) || 1,
    limit = result.value?.limit ?? defaultLimit,
    values = { ...filters() },
  ) {
    const query = new URLSearchParams(values);
    const previous = result.value;
    if (
      (previous &&
        (query.toString() !==
          new URLSearchParams(previous.filters).toString() ||
          limit !== previous.limit)) ||
      !Number.isSafeInteger(page) ||
      page < 1
    )
      page = 1;

    for (let attempt = 0; attempt < 2; attempt++) {
      if (route.fullPath !== activePath) return;
      query.set("page", String(page));
      query.set("limit", String(limit));
      const data = await request<PageResponse<T>>(path + "?" + query);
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

      const totalPages = lastPage(total, limit);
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
          filters: values,
        };
        await rememberPage(total === 0 ? 1 : current, limit, values);
        return;
      }
      if (attempt === 1 || page === 1) break;
      page = totalPages;
      await rememberPage(page, limit, values);
    }
    throw Error(
      "Records exist but this page could not be loaded. Please retry.",
    );
  }

  return { result, loadPage, restoreList, remember, reloadAfterDelete };
}
