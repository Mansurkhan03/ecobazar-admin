import { releaseHeaders, report } from "./shared/monitoring";
import { locale } from "./shared/i18n";
import type { ApiError, ApiErrorBody } from "./shared/api/types";
import { reactive } from "vue";
export const base = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
interface Staff {
  id: number;
  name: string;
  email: string;
  roles: string[];
  capabilities: Record<string, boolean>;
}
export const session = reactive({
  token: sessionStorage.getItem("admin.access") || "",
  user: null as Staff | null,
  forbidden: false,
  notice: "",
});
let sessionRequests = new AbortController();

export function clear(forbidden = false) {
  sessionRequests.abort();
  sessionRequests = new AbortController();
  Object.assign(session, { token: "", user: null, forbidden, notice: "" });
  sessionStorage.removeItem("admin.access");
  localStorage.removeItem("admin.access");
}
export async function request<T = unknown>(
  path: string,
  method = "GET",
  payload?: unknown,
  requestKey?: string,
): Promise<T> {
  const token = session.token,
    form = payload instanceof FormData;
  const { signal } = sessionRequests;
  const response = await fetch(base + path, {
    method,
    signal,
    cache: "no-store",
    headers: {
      ...releaseHeaders,
      Accept: "application/json",
      "Accept-Language": locale.value,
      ...(requestKey ? { "Idempotency-Key": requestKey } : {}),
      ...(payload && !form ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: form ? payload : JSON.stringify(payload),
  }).catch((error) => {
    if (signal.aborted) throw error;
    report("network");
    throw Error("Cannot reach the API. Check the connection and try again.");
  });
  const text =
    response.status === 204 || response.status === 205
      ? ""
      : await response.text();
  let data;
  if (text.trim()) {
    try {
      data = JSON.parse(text);
    } catch {
      if (response.ok)
        throw Error("The API returned an invalid response. Please retry.");
    }
  } else if (
    response.ok &&
    response.status !== 204 &&
    response.status !== 205 &&
    method !== "DELETE"
  ) {
    throw Error("The API returned an invalid response. Please retry.");
  }
  signal.throwIfAborted();
  if (token !== session.token) throw Error("The session changed.");
  if (response.status === 401 && token) {
    clear();
    session.notice = "Your session is no longer valid. Sign in again.";
    throw Object.assign(Error(session.notice), { status: 401, fields: {} });
  }
  if (response.status === 403)
    throw Error("Access denied. Your role does not permit this action.");
  if (!response.ok) {
    const failure = data as ApiErrorBody | null;
    throw Object.assign(
      Error(
        failure?.detail ||
          failure?.message ||
          "Request failed (" + response.status + ").",
      ),
      {
        status: response.status,
        requestId: response.headers.get("X-Request-ID"),
        fields: Object.fromEntries(
          (failure?.violations || []).map((v) => [v.propertyPath, v.message]),
        ),
      },
    ) satisfies ApiError;
  }
  return data;
}
export function can(key: string) {
  return (
    !!session.user &&
    (session.user.roles?.includes("ROLE_ADMIN") ||
      session.user.capabilities?.[key] === true)
  );
}
export function visible(key: string) {
  const permissions: Record<string, string> = {
    products: "catalog",
    inventory: "catalog",
    categories: "catalog",
    "promo-codes": "promos",
    returns: "fulfillment",
    orders: "orders",
    customers: "customers",
    "audit-logs": "audit",
    staff: "staff",
  };
  return can(permissions[key] || "administration");
}
export async function identify() {
  const user = await request<Staff>("/me");
  if (!user) throw Error("The API returned an invalid response. Please retry.");
  if (
    !user.roles?.includes("ROLE_ADMIN") &&
    !Object.values(user.capabilities || {}).some(Boolean)
  ) {
    clear(true);
    throw Error("Administrator access required.");
  }
  session.user = user;
}
export async function login(email: string, password: string) {
  clear();
  const { token } = await request<{ token: string }>("/auth/login", "POST", {
    email,
    password,
  });
  if (!token) throw Error("No session returned.");
  session.token = token;
  try {
    await identify();
  } catch (error) {
    if (session.token === token) clear();
    throw error;
  }
  sessionStorage.setItem("admin.access", token);
}
async function revoke(token: string) {
  try {
    const response = await fetch(base + "/auth/logout", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/json",
        "Accept-Language": locale.value,
      },
      keepalive: true,
      signal: AbortSignal.timeout(4000),
    });
    return response.ok || response.status === 401;
  } catch {
    return false;
  }
}

export async function logout() {
  let confirmation;
  try {
    confirmation = revoke(session.token);
  } finally {
    clear();
    for (const storage of [sessionStorage, localStorage]) {
      for (const key of Object.keys(storage)) {
        if (key.startsWith("admin.refund.")) storage.removeItem(key);
      }
    }
  }
  const { signal } = sessionRequests;
  if (!(await confirmation) && !signal.aborted && !session.token)
    session.notice =
      "Signed out on this device. Server sign-out could not be confirmed.";
}

export const itemPath = (resource: string, id: number | string) =>
  "/admin/" + resource + "/" + encodeURIComponent(id);
export { formatMoney as amount } from "./shared/i18n";
