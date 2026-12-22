import type { ApiError } from "./shared/api/types";
import { reactive } from "vue";
export const base = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
interface Staff {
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
      Accept: "application/json",
      ...(requestKey ? { "Idempotency-Key": requestKey } : {}),
      ...(payload && !form ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: form ? payload : JSON.stringify(payload),
  });
  const data = await response.json().catch(() => null);
  signal.throwIfAborted();
  if (token !== session.token) throw Error("The session changed.");
  if (response.status === 401) clear();
  if (response.status === 403)
    throw Error("Access denied. Your role does not permit this action.");
  if (!response.ok)
    throw Object.assign(
      Error(
        data?.detail ||
          data?.message ||
          "Request failed (" + response.status + ").",
      ),
      {
        status: response.status,
        fields: Object.fromEntries(
          (data?.violations || []).map(
            (v: { propertyPath: string; message: string }) => [
              v.propertyPath,
              v.message,
            ],
          ),
        ),
      },
    ) satisfies ApiError;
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
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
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
export function amount(value: number, currency: string) {
  const fmt = new Intl.NumberFormat(undefined, { style: "currency", currency });
  return fmt.format(
    value / 10 ** (fmt.resolvedOptions().maximumFractionDigits ?? 2),
  );
}
