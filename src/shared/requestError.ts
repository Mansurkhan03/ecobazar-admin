import type { ApiError } from "./api/types";
export function requestError(cause: unknown): Error & Partial<ApiError> {
  return cause instanceof Error
    ? cause
    : new Error("Request failed. Please try again.");
}
