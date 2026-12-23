import { request, itemPath } from "../../api";
import type { Schemas } from "../../shared/api/types";
import { payload, type Draft, type Promo } from "./draft";
const endpoint = "/admin/promo-codes";
const path = (id: number | string) => itemPath("promo-codes", id);
export const listCodes = () => request<Schemas["PromoCodePage"]>(endpoint);
export const getCode = (id: string) => request<Promo>(path(id));
export const saveCode = (draft: Draft) =>
  request<Promo>(
    draft.id ? path(draft.id) : endpoint,
    draft.id ? "PATCH" : "POST",
    payload(draft),
  );
export const toggleCode = (row: Promo) =>
  row.isActive
    ? request(path(row.id), "DELETE")
    : request<Promo>(path(row.id), "PATCH", { isActive: true });
