import type { components } from "../../../generated/shop";
export type Schemas = components["schemas"];
export type ApiErrorBody = Schemas["ApiError"];
export type PaginatedResponse<T> = Omit<Schemas["Page"], "items"> & {
  items: T[];
};
export interface ApiError extends Error {
  status: number;
  fields: Record<string, string>;
}
