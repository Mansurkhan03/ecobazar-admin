import { ref } from "vue";
import { request } from "./api";

export function usePagination(path, filters, defaultLimit) {
  const result = ref(null);
  let appliedFilters;

  async function loadPage(
    page = result.value?.page ?? 1,
    limit = result.value?.limit ?? defaultLimit,
  ) {
    const query = new URLSearchParams(filters());
    const criteria = query.toString();
    if (
      criteria !== appliedFilters ||
      limit !== result.value?.limit ||
      !Number.isInteger(page) ||
      page < 1
    )
      page = 1;

    for (let attempt = 0; attempt < 2; attempt++) {
      query.set("page", page);
      query.set("limit", limit);
      const data = await request(path + "?" + query);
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
        return;
      }
      if (page === 1) break;
      page = totalPages;
    }
    throw Error(
      "Records exist but this page could not be loaded. Please retry.",
    );
  }

  return { result, loadPage };
}
