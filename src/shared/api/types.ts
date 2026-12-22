export interface PaginatedResponse<T> {
  items: T[];
  total: number;
}
export interface ApiError extends Error {
  status: number;
  fields: Record<string, string>;
}
